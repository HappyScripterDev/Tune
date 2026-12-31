/** Starts the built app with an empty data folder, creates an account and opens every settings page.
 *  Run it with `npm run smoke` after `npm run build`. The window stays off screen. */
const { app, BrowserWindow } = require('electron')
const { mkdtempSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')

const root = resolve(__dirname, '..')
const data = mkdtempSync(join(tmpdir(), 'tune-smoke-'))
writeFileSync(join(data, 'library.json'), JSON.stringify({ settings: { language: 'en', volume: 0 } }))
process.env.KULISSE_TEST = '1'
process.env.KULISSE_DATA = data
app.setAppPath(root)

const wait = (ms) => new Promise((go) => setTimeout(go, ms))
const end = (code, text) => {
  // GitHub shows lines like this one on the run's summary page
  console.log(code ? `::error::${text}` : text)
  app.exit(code)
}
const errors = []
app.on('web-contents-created', (_event, contents) => contents.on('console-message', (e) => {
  if (e.level === 'error' && e.sourceId.startsWith('kulisse://app/assets')) errors.push(e.message)
}))

async function run() {
  let js
  const until = async (what, code) => {
    for (let i = 0; i < 150; i++) {
      if (await js(code).catch(() => false)) return
      await wait(100)
    }
    throw new Error(`Timed out: ${what}`)
  }
  let ui
  for (let i = 0; i < 150 && !ui; i++) {
    ui = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().endsWith('/index.html'))
    await wait(100)
  }
  if (!ui) throw new Error('No window')
  js = (code) => ui.webContents.executeJavaScript(code, true)
  const click = (text) => js(`(() => { const b = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || b.textContent) === ${JSON.stringify(text)}); b?.click(); return !!b })()`)

  await until('sign-in', `document.querySelectorAll('form input').length === 3`)
  const r = await js(`kulisse.account.register('smoke@example.org', 'smoke-test-password', 'Smoke')`)
  if (!r.ok) throw new Error(`Register: ${r.code}`)
  ui.webContents.reload()
  await until('stage', `!!document.querySelector('[aria-label="Settings"]')`)
  await click('Settings')
  await until('settings', `document.querySelectorAll('.part').length > 5`)
  const parts = await js(`[...document.querySelectorAll('.part')].map((b) => b.textContent)`)
  for (const part of parts) {
    await click(part)
    await until(part, `document.querySelector('#settings h2')?.textContent === ${JSON.stringify(part)} && document.querySelector('#settings').textContent.length > ${part.length + 10}`)
  }
  if (errors.length > 0) throw new Error(`Console: ${errors.join(' | ')}`)
  return `Smoke test passed on ${process.platform}: ${parts.length} settings pages`
}

app.whenReady().then(() => Promise.race([run(), wait(60000).then(() => { throw new Error('Took longer than a minute') })])).then((text) => end(0, text), (error) => end(1, error.message))
require(join(root, 'out/main/index.js'))
