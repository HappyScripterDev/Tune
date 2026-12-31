// Starts an installed older Tune, presses "Update" and checks that the latest release runs afterwards
// with the same account. Usage: node scripts/update-test.mjs <program> [arguments]
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdtempSync, openSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'

const [program, ...args] = process.argv.slice(2)
const windows = process.platform === 'win32'
const log = join(mkdtempSync(join(tmpdir(), 'tune-log-')), 'tune.log')
const env = { ...process.env, KULISSE_TEST: '1', KULISSE_DATA: mkdtempSync(join(tmpdir(), 'tune-update-')) }

async function until(what, seconds, look) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(500)) {
    const found = await Promise.resolve().then(look).catch(() => null)
    if (found) return found
  }
  throw new Error(`Timed out: ${what}`)
}
/** Process numbers of every running Tune */
const running = () => {
  try {
    const text = windows ? execFileSync('tasklist', ['/FO', 'CSV', '/NH', '/FI', 'IMAGENAME eq Tune.exe'], { encoding: 'utf8' }) : execFileSync('pgrep', ['-x', 'tune'], { encoding: 'utf8' })
    return [...text.matchAll(windows ? /"Tune\.exe","(\d+)"/g : /(\d+)/g)].map((m) => m[1])
  } catch {
    return []
  }
}
async function stop() {
  try {
    execFileSync(...(windows ? ['taskkill', ['/F', '/T', '/IM', 'Tune.exe']] : ['pkill', ['-x', 'tune']]), { stdio: 'ignore' })
  } catch { /* already gone */ }
  await until('Tune ends', 20, () => running().length === 0)
}

/** Starts Tune and returns a function that runs code in its window */
async function start(file) {
  const child = spawn(file, [...args, '--remote-debugging-port=9333'], { env, stdio: ['ignore', openSync(log, 'a'), openSync(log, 'a')], detached: true })
  child.on('error', (error) => console.log(`::error::${error.message}`))
  child.unref()
  const page = await until('window', 60, async () => (await (await fetch('http://127.0.0.1:9333/json')).json()).find((p) => p.url.endsWith('/index.html')))
  const socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((go, fail) => { socket.onopen = go; socket.onerror = fail })
  let id = 0
  const js = (expression) => new Promise((go, fail) => {
    const mine = ++id
    const timer = setTimeout(() => fail(new Error('No answer')), 8000)
    socket.addEventListener('message', function on({ data }) {
      const m = JSON.parse(data)
      if (m.id !== mine) return
      clearTimeout(timer)
      socket.removeEventListener('message', on)
      go(m.result?.result?.value)
    })
    socket.send(JSON.stringify({ id: mine, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }))
  })
  await until('interface', 30, () => js(`!!window.kulisse && document.querySelectorAll('button').length > 0`))
  return js
}

async function run() {
  const js = await start(program)
  const account = await js(`kulisse.account.register('update@example.org', 'update-test-password', 'Update')`)
  if (!account?.ok) throw new Error(`Register: ${JSON.stringify(account)}`)
  await js('kulisse.update.check()')
  const before = await until('the new version is found', 60, async () => { const s = await js('kulisse.update.state()'); return s?.next && s })
  console.log(`Found ${before.next.version}, installed is ${before.current}`)
  const old = new Set(running())
  void js('kulisse.update.run()').catch(() => {})
  const shown = new Set()
  const end = await until('download and restart', 240, async () => {
    const s = await js('kulisse.update.state()').catch(() => null)
    if (s?.next) shown.add(`${s.next.step} ${s.next.percent}%`)
    return s?.next?.step === 'failed' ? 'failed' : !s && 'gone'
  })
  console.log(`Steps: ${[...shown].join(', ')}`)
  if (end === 'failed') throw new Error('The update failed')
  await until('Tune starts again by itself', 120, () => running().some((id) => !old.has(id)))
  await wait(5000)
  console.log('Tune is running again')
  await stop()
  // An AppImage carries its version in the name, so the new file has a new one
  const file = existsSync(program) ? program : join(dirname(program), readdirSync(dirname(program)).find((f) => f.endsWith(`${before.next.version}.AppImage`)))
  const next = await start(file)
  const after = await next('kulisse.update.state()')
  const login = await next(`kulisse.account.login('update@example.org', 'update-test-password')`)
  await stop()
  if (after.current !== before.next.version) throw new Error(`Still ${after.current}`)
  if (!login?.ok) throw new Error(`The account is gone: ${JSON.stringify(login)}`)
  return `Update from ${before.current} to ${after.current} works, the account is still there`
}

run().then((text) => { console.log(`::notice::${text}`); process.exit(0) }, async (error) => { console.log(`::error::${error.message}. Tune said: ${readFileSync(log, 'utf8').slice(-1500).replaceAll('\n', '%0A')}`); await stop().catch(() => {}); process.exit(1) })
