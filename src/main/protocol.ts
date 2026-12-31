import { createReadStream, existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { Readable } from 'node:stream'
import type { Session } from 'electron'
import type { LocalFiles } from './local'

const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' }
const none = (status = 404): Response => new Response(null, { status })

/** Bereichsanfragen sind noetig, damit man in eigenen Dateien springen kann. */
async function file(path: string, type: string, range: string | null): Promise<Response> {
  if (!existsSync(path)) return none()
  const { size } = await stat(path)
  const asked = /^bytes=(\d+)-(\d*)$/.exec(range ?? '')
  const from = asked ? Number(asked[1]) : 0
  const to = asked?.[2] ? Math.min(Number(asked[2]), size - 1) : size - 1
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
  const body = Readable.toWeb(createReadStream(path, { start: from, end: to })) as ReadableStream
  const headers: Record<string, string> = { 'Content-Type': type, 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes' }
  if (asked) headers['Content-Range'] = `bytes ${from}-${to}/${size}`
  return new Response(body, { status: asked ? 206 : 200, headers })
}

export function serve(session: Session, root: string, local: LocalFiles, wallpaper: string): void {
  session.protocol.handle('kulisse', async (request) => {
    const url = new URL(request.url)
    const path = decodeURIComponent(url.pathname)
    if (url.host === 'app') {
      const target = normalize(join(root, path))
      if (!target.startsWith(root + sep) || !existsSync(target)) return none()
      return new Response(new Uint8Array(await readFile(target)), { headers: { 'Content-Type': MIME[extname(target)] ?? 'application/octet-stream' } })
    }
    if (url.host !== 'media') return none()
    const [, what, ref = ''] = path.split('/')
    if (what === 'wallpaper') return file(wallpaper, 'image/*', null)
    if (what === 'file') {
      const found = local.path(ref)
      return found ? file(found.path, found.type, request.headers.get('Range')) : none()
    }
    if (what === 'cover') {
      const found = await local.cover(ref).catch(() => undefined)
      return found ? new Response(new Uint8Array(found.data), { headers: { 'Content-Type': found.type, 'Cache-Control': 'max-age=86400' } }) : none()
    }
    return none()
  })
}
