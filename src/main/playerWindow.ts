import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { bestMatch } from '@shared/match'
import type { Fade, Found, PlayerCommand, PlayerEvent, PlayerSource, Track } from '@shared/types'
import { cleanPlayerEvent } from '@shared/validate'
import { BrowserWindow, ipcMain, nativeImage, type Session } from 'electron'
import { AppError } from './errors'
import type { LocalFiles } from './local'
import type { WidgetSound } from './music/soundcloud'
import type { MusicSource } from './music/source'

/** YouTube verlangt von Desktop-Apps, sich ueber den Referer mit ihrer App-Kennung auszuweisen:
 *  https://developers.google.com/youtube/terms/required-minimum-functionality */
const APP_REFERER = 'https://app.kulisse.desktop/'

export class PlayerWindow {
  private readonly window: BrowserWindow
  private readonly ready: Promise<void>
  private latest = 0
  /** Pause und Sprung koennen kommen, bevor der Titel ueberhaupt gefunden ist */
  private wish = { paused: false, at: 0 }
  private now: { track: Track; key: number; volume: number; fade: number; level: number; tried: Set<string> } | undefined
  private readonly asked = new Map<number, (sounds: WidgetSound[]) => void>()
  private askId = 0

  constructor(session: Session, preloadDir: string, url: string, private readonly music: MusicSource, private readonly local: LocalFiles, private readonly emit: (event: PlayerEvent) => void) {
    session.webRequest.onBeforeSendHeaders({ urls: ['https://www.youtube.com/embed/*'] }, (details, done) => {
      done({ requestHeaders: { ...details.requestHeaders, Referer: APP_REFERER } })
    })
    session.setPermissionRequestHandler((_contents, _permission, done) => done(false))
    this.window = new BrowserWindow({
      show: false, width: 640, height: 400, skipTaskbar: true,
      webPreferences: { session, preload: join(preloadDir, 'player.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
    })
    this.window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    this.window.webContents.on('will-navigate', (event) => event.preventDefault())
    const mine = (event: Electron.IpcMainEvent): boolean => event.senderFrame === this.window.webContents.mainFrame
    this.ready = new Promise((done) => ipcMain.on('player:ready', (event) => mine(event) && done()))
    ipcMain.on('player:event', (event, data: unknown) => {
      const clean = mine(event) ? cleanPlayerEvent(data) : null
      if (clean) void this.handle(clean)
    })
    ipcMain.on('player:sounds', (event, id: number, sounds: WidgetSound[]) => {
      if (!mine(event)) return
      this.asked.get(id)?.(Array.isArray(sounds) ? sounds : [])
      this.asked.delete(id)
    })
    void this.window.loadURL(url)
  }

  /** Beim Beenden schliesst Electron dieses Fenster manchmal vor der Oberflaeche */
  get gone(): boolean {
    return this.window.isDestroyed()
  }
  get contents(): Electron.WebContents {
    return this.window.webContents
  }

  destroy(): void {
    if (!this.window.isDestroyed()) this.window.destroy()
  }

  async find(track: Track): Promise<Found> {
    return (await this.resolve(track)).found
  }

  async load(track: Track, key: number, volume: number, fade: Fade, level: number): Promise<Found> {
    this.latest = key
    this.now = undefined
    this.wish = { paused: false, at: 0 }
    this.send({ type: 'leave', ...fade })
    this.emit({ type: 'state', key, state: 'loading' })
    if (track.source === 'spotify' && !track.match) {
      // Beim schnellen Weiterschalten nicht fuer jeden Titel suchen
      await new Promise((go) => setTimeout(go, 250))
      if (this.latest !== key) return {}
    }
    const { source, found } = await this.resolve(track)
    // Inzwischen kann schon der naechste Titel gewaehlt sein
    if (this.latest !== key) return found
    this.now = { track: { ...track, ...(track.cover ? {} : found) }, key, volume, fade: fade.in, level, tried: new Set(source.kind === 'youtube' ? [source.id] : []) }
    await this.ready
    if (this.latest === key) await this.play(source)
    return found
  }

  async command(command: Exclude<PlayerCommand, { type: 'load' | 'leave' }>): Promise<void> {
    if (command.type === 'volume' && this.now) this.now.volume = command.volume
    if (command.type === 'level' && this.now?.key === command.key) this.now.level = command.level
    if (command.type === 'stop') {
      this.latest = -1
      this.now = undefined
    } else if (command.type === 'seek') this.wish.at = command.time
    else if (command.type === 'play' || command.type === 'pause') this.wish.paused = command.type === 'pause'
    await this.ready
    this.send(command)
  }

  async sounds(url: string): Promise<WidgetSound[]> {
    await this.ready
    const id = ++this.askId
    return new Promise((done, fail) => {
      this.asked.set(id, done)
      setTimeout(() => this.asked.delete(id) && fail(new AppError('not-found')), 15000)
      this.window.webContents.send('player:sounds', id, url)
    })
  }

  private async resolve(track: Track): Promise<{ source: PlayerSource; found: Found }> {
    switch (track.source) {
      case 'youtube':
        return { source: { kind: 'youtube', id: track.ref }, found: {} }
      case 'soundcloud':
        return { source: { kind: 'soundcloud', url: track.ref }, found: {} }
      case 'local': {
        const found = this.local.path(track.ref)
        if (!found || !existsSync(found.path)) throw new AppError('missing-file')
        return { source: { kind: 'file', url: `kulisse://media/file/${track.ref}` }, found: {} }
      }
      case 'spotify': {
        if (track.match) return { source: { kind: 'youtube', id: track.match }, found: {} }
        const { tracks } = await this.music.search(`${track.title} ${track.artists[0]?.name ?? ''}`, 'song')
        const best = bestMatch(track, tracks)
        if (!best) throw new AppError('not-found')
        return { source: { kind: 'youtube', id: best.ref }, found: { match: best.ref, ...(best.cover ? { cover: best.cover } : {}) } }
      }
    }
  }

  private async play(source: PlayerSource): Promise<void> {
    const now = this.now!
    const { track, key } = now
    const cover = await this.artwork(track)
    if (this.now !== now) return
    this.send({
      type: 'load', key, source, volume: now.volume, fade: now.fade, level: now.level, ...this.wish,
      meta: { title: track.title, artist: track.artists.map((a) => a.name).join(', '), album: track.album?.name ?? '', ...(cover ? { cover } : {}) },
    })
  }

  /** Windows nimmt nur Bilder aus dem Netz oder als Daten, nicht ueber kulisse:// */
  private async artwork({ source, ref, cover }: Track): Promise<string | undefined> {
    if (source !== 'local' || !cover) return cover
    const picture = await this.local.cover(ref).catch(() => undefined)
    const image = nativeImage.createFromBuffer(Buffer.from(picture?.data ?? []))
    return image.isEmpty() ? undefined : image.resize({ width: 300 }).toDataURL()
  }

  private async handle(event: PlayerEvent): Promise<void> {
    if (event.type === 'error') {
      const { now } = this
      if (!now || event.key !== now.key) return
      const isTube = now.track.source === 'youtube' || now.track.source === 'spotify'
      if (event.code === 'unplayable' && isTube && now.tried.size < 3) {
        const others = await this.music.alternatives(now.track).catch(() => [])
        const other = bestMatch(now.track, others.filter((o) => !now.tried.has(o.ref)))
        if (this.now !== now) return
        if (other) {
          now.tried.add(other.ref)
          await this.play({ kind: 'youtube', id: other.ref })
          return
        }
      }
    }
    this.emit(event)
  }

  private send(command: PlayerCommand): void {
    if (!this.window.isDestroyed()) this.window.webContents.send('player:command', command)
  }
}
