import { copyFile, readFile, rm, stat, writeFile } from 'node:fs/promises'
import type { AccountState } from '@shared/account'
import { bestMatch } from '@shared/match'
import { isMusicHost, parseLink, sharePart } from '@shared/links'
import { BLEND_SECONDS } from '@shared/blend'
import { TEMPO } from '@shared/sound'
import { extractPalette } from '@shared/palette'
import type { ImportResult, PlayerCommand, Result, SearchKind, Track } from '@shared/types'
import { cleanBackup, cleanBar, cleanCover, cleanFade, cleanLibrary, cleanLines, cleanPresence, cleanSession, cleanTrack, isCollectionId, isDiscordId } from '@shared/validate'
import { app, type BrowserWindow, clipboard, dialog, ipcMain, nativeImage, shell } from 'electron'
import { AppError } from './errors'
import { request } from './http'
import type { Accounts } from './accounts'
import { genre } from './genre'
import type { LocalFiles } from './local'
import { lyrics } from './lyrics'
import { importSoundcloud } from './music/soundcloud'
import type { MusicSource } from './music/source'
import { importSpotify } from './music/spotify'
import type { Bar } from './bar'
import type { Discord } from './discord'
import type { PlayerWindow } from './playerWindow'
import { packShare, readShare } from './share'
import type { Store } from './store'
import type { Thumbs } from './thumbs'
import type { Updates } from './updates'

interface Deps { window: BrowserWindow; player: PlayerWindow; bar: Bar; thumbs: Thumbs; discord: Discord; takeLink(): string | undefined; tap(mute: boolean): Promise<void>; music: MusicSource; store: Store; local: LocalFiles; wallpaper: string; accounts: Accounts; updates: Updates; flush(): Promise<void> }

/** Levelling never makes a track more than twice as loud */
const LOUDEST = 2
const bad = (): never => {
  throw new AppError('unknown')
}
/** Everything else only works after sign-in */
const OPEN = ['account:register', 'account:login', 'update:check', 'update:run']
const track = (v: unknown) => cleanTrack(v) ?? bad()

export function registerIpc({ window, player, bar, thumbs, discord, takeLink, tap, music, store, local, wallpaper, accounts, updates, flush }: Deps): void {
  const mine = (event: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent): boolean => event.senderFrame === window.webContents.mainFrame
  const handle = <T>(channel: string, run: (...args: unknown[]) => Promise<T> | T): void => {
    ipcMain.handle(channel, async (event, ...args): Promise<Result<T>> => {
      if (!mine(event) || (!accounts.user && !OPEN.includes(channel))) return { ok: false, code: 'unknown' }
      try {
        return { ok: true, value: await run(...args) }
      } catch (error) {
        if (error instanceof AppError) return { ok: false, code: error.code }
        console.error(channel, error)
        return { ok: false, code: 'unknown' }
      }
    })
  }

  ipcMain.handle('account:state', (event): AccountState | null => {
    if (!mine(event)) return null
    const { likes, playlists, history, settings } = store.library
    return { user: accounts.user, known: accounts.known, keeps: !accounts.known && likes.length + playlists.length + history.length > 0, language: settings.language }
  })
  const enter = async (): Promise<null> => {
    await store.open(accounts.folder)
    return null
  }
  handle('account:register', async (email, password, name) => {
    await accounts.register(email, password, name)
    return enter()
  })
  handle('account:login', async (email, password) => {
    await accounts.login(email, password)
    return enter()
  })
  handle('account:logout', async () => {
    await flush()
    await accounts.logout()
    void player.command({ type: 'stop' })
    bar.show(null)
    thumbs.show(null)
    void discord.show('', null)
    // Answer first, then reload
    setImmediate(() => window.webContents.reload())
    return null
  })

  handle('account:password', async (old, next) => {
    await accounts.changePassword(old, next)
    return null
  })

  // shortcut: Windows only for now, Linux would need a .desktop file in ~/.config/autostart
  const canAutostart = process.platform === 'win32' && app.isPackaged && !process.env.KULISSE_TEST
  handle('system:autostart', () => (canAutostart ? app.getLoginItemSettings().openAtLogin : null))
  handle('system:set-autostart', (on) => {
    if (canAutostart) app.setLoginItemSettings({ openAtLogin: on === true })
    return null
  })
  handle('system:open-data', async () => {
    if (await shell.openPath(app.getPath('userData'))) return bad()
    return null
  })

  ipcMain.handle('update:state', (event) => (mine(event) ? { current: app.getVersion(), next: updates.now } : null))
  handle('update:check', () => updates.check())
  handle('update:run', async () => {
    await updates.run()
    return null
  })

  handle('music:genre', (artist) => (typeof artist === 'string' && artist.length > 0 && artist.length <= 200 ? genre(artist) : bad()))
  handle('music:search', (query, kind) => {
    if (typeof query !== 'string' || query.trim().length === 0 || query.length > 200) return bad()
    if (kind !== 'song' && kind !== 'album' && kind !== 'artist') return bad()
    return music.search(query.trim(), kind satisfies SearchKind)
  })
  handle('music:collection', (id) => (isCollectionId(id) ? music.collection(id) : bad()))
  handle('music:home', () => music.home())
  handle('music:related', async (value) => {
    const t = track(value)
    // YouTube only knows files and SoundCloud tracks if it has the same song
    const id = t.source === 'youtube' ? t.ref : (t.match ?? bestMatch(t, (await music.search(`${t.title} ${t.artists[0]?.name ?? ''}`.slice(0, 200), 'song')).tracks)?.ref)
    return id ? music.related(id) : []
  })

  /** A list somebody shared from Tune */
  const openShare = async (url: string): Promise<ImportResult> => {
    const shared = readShare(sharePart(url) ?? '')
    if (!shared) throw new AppError('bad-link')
    if (shared.collection) {
      const { id, title, tracks } = await music.collection(shared.collection)
      return { id, title: title || shared.title, tracks, truncated: false, missing: 0 }
    }
    const found = new Map((await music.tracks(shared.items.filter((i) => typeof i === 'string'))).map((t) => [t.ref, t]))
    const tracks = shared.items.flatMap((i): Track[] => { const t = typeof i === 'string' ? found.get(i) : i; return t ? [t] : [] })
    if (tracks.length === 0) throw new AppError('not-found')
    return { title: shared.title, tracks, truncated: false, missing: shared.items.length - tracks.length }
  }
  handle('share:copy', (title, tracks, id) => {
    if (typeof title !== 'string' || !title.trim() || !Array.isArray(tracks) || (id !== undefined && !isCollectionId(id))) return bad()
    const packed = packShare(title.trim().slice(0, 200), tracks.map(track), id)
    if (!packed) throw new AppError('too-long')
    clipboard.writeText(packed.link)
    return packed.missing
  })
  handle('share:take', () => {
    const url = takeLink()
    return url ? openShare(url) : null
  })

  handle('import', async (url): Promise<ImportResult> => {
    if (typeof url === 'string' && sharePart(url)) return openShare(url)
    const link = typeof url === 'string' && url.length < 2000 ? parseLink(url) : null
    if (!link) throw new AppError(typeof url === 'string' && isMusicHost(url) ? 'unsupported-link' : 'bad-link')
    if (link.source === 'spotify') return importSpotify(link.kind, link.id)
    if (link.source === 'soundcloud') return importSoundcloud(link.url, (u) => player.sounds(u))
    if (link.kind === 'video') {
      const one = await music.track(link.id)
      return { title: one.title, tracks: [one], truncated: false, missing: 0 }
    }
    const list = await music.collection(`yt:${link.id}`)
    if (list.tracks.length === 0) throw new AppError('not-found')
    return { title: list.title, tracks: list.tracks, truncated: false, missing: 0 }
  })

  handle('lyrics', (value) => lyrics(track(value)))

  const palettes = new Map<string, string[]>()
  handle('palette', async (value) => {
    const cover = cleanCover(value) ?? bad()
    const known = palettes.get(cover)
    if (known) return known
    const ref = /^kulisse:\/\/media\/cover\/([a-f0-9]{16})$/.exec(cover)?.[1]
    const data = ref ? (await local.cover(ref))?.data : new Uint8Array(await (await request(cover)).arrayBuffer())
    const image = nativeImage.createFromBuffer(Buffer.from(data ?? []))
    if (image.isEmpty()) throw new AppError('not-found')
    const colors = extractPalette(image.resize({ width: 40, height: 40 }).toBitmap())
    if (palettes.size > 500) palettes.clear()
    palettes.set(cover, colors)
    return colors
  })

  ipcMain.handle('library:load', (event) => (mine(event) && accounts.user ? store.library : null))
  handle('library:save', async (value) => {
    const next = cleanLibrary(value)
    // Only the main process changes folders and background, through real dialogs. The interface may only remove folders.
    const known = store.library.settings
    next.settings.folders = known.folders.filter((f) => next.settings.folders.includes(f))
    next.settings.wallpaper = known.wallpaper
    next.settings.barAt = known.barAt
    await store.save(next)
    return null
  })

  ipcMain.handle('session:load', (event) => (mine(event) && accounts.user ? store.session : null))
  handle('session:save', async (value) => {
    await store.saveSession(cleanSession(value))
    return null
  })

  handle('backup:save', async (id) => {
    const { likes, playlists, settings } = store.library
    const one = typeof id === 'string' ? (playlists.find((p) => p.id === id) ?? bad()) : undefined
    const name = one ? one.title.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Playlist' : 'Tune Playlists'
    const picked = await dialog.showSaveDialog(window, { defaultPath: `${name}.json`, filters: [{ name: settings.language === 'en' ? 'Tune playlists' : 'Tune-Playlists', extensions: ['json'] }] })
    if (!picked.filePath) return false
    await writeFile(picked.filePath, JSON.stringify({ app: 'tune', version: 1, likes: one ? [] : likes, playlists: one ? [one] : playlists }), 'utf8')
    return true
  })
  handle('backup:open', async () => {
    const picked = await dialog.showOpenDialog(window, { properties: ['openFile'], filters: [{ name: store.library.settings.language === 'en' ? 'Tune playlists' : 'Tune-Playlists', extensions: ['json'] }] })
    const file = picked.filePaths[0]
    if (!file) return null
    if ((await stat(file)).size > 200e6) throw new AppError('bad-backup')
    const text = await readFile(file, 'utf8')
    try {
      return cleanBackup(JSON.parse(text.replace(/^\uFEFF/, ''))) ?? bad()
    } catch {
      throw new AppError('bad-backup')
    }
  })

  handle('discord:show', (id, presence) => discord.show(isDiscordId(id) ? id : '', cleanPresence(presence)))

  handle('local:add', async () => {
    const picked = await dialog.showOpenDialog(window, { properties: ['openDirectory'] })
    const folder = picked.filePaths[0]
    if (!folder) return null
    const { settings } = store.library
    if (!settings.folders.includes(folder)) settings.folders.push(folder)
    await store.save(store.library)
    return folder
  })
  handle('local:scan', () => local.scan(store.library.settings.folders))

  handle('wallpaper:choose', async () => {
    const picked = await dialog.showOpenDialog(window, { properties: ['openFile'], filters: [{ name: store.library.settings.language === 'en' ? 'Image' : 'Bild', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif'] }] })
    if (!picked.filePaths[0]) return false
    await copyFile(picked.filePaths[0], wallpaper)
    store.library.settings.wallpaper = true
    await store.save(store.library)
    return true
  })
  handle('wallpaper:clear', async () => {
    await rm(wallpaper, { force: true })
    store.library.settings.wallpaper = false
    await store.save(store.library)
    return null
  })

  handle('player:find', (value) => player.find(track(value)))
  handle('player:load', (value, key, volume, fade, level) => {
    if (typeof key !== 'number' || typeof volume !== 'number' || typeof level !== 'number') return bad()
    return player.load(track(value), key, Math.min(1, Math.max(0, volume)), cleanFade(fade), Math.min(LOUDEST, Math.max(0, level)))
  })
  ipcMain.on('player:do', (event, command: PlayerCommand) => {
    if (!mine(event)) return
    const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0
    if (command?.type === 'play' || command?.type === 'pause' || command?.type === 'stop') void player.command({ type: command.type })
    else if (command?.type === 'seek' && number(command.time)) void player.command({ type: 'seek', time: command.time })
    else if (command?.type === 'volume' && number(command.volume)) void player.command({ type: 'volume', volume: Math.min(1, command.volume) })
    else if (command?.type === 'rate' && number(command.rate)) void player.command({ type: 'rate', rate: Math.min(TEMPO.max, Math.max(TEMPO.min, command.rate)), linked: command.linked === true })
    else if (command?.type === 'blend' && number(command.tail)) void player.command({ type: 'blend', tail: Math.min(BLEND_SECONDS.max, command.tail), two: command.two === true })
    else if (command?.type === 'level' && number(command.key) && number(command.level)) void player.command({ type: 'level', key: command.key, level: Math.min(LOUDEST, command.level) })
    else if (command?.type === 'sleep' && number(command.seconds)) void player.command({ type: 'sleep', seconds: Math.min(86400, command.seconds) })
  })
  handle('sound:tap', async (mute) => {
    await tap(mute === true)
    return null
  })
  ipcMain.on('bar:state', (event, state: unknown) => {
    if (!mine(event)) return
    const clean = cleanBar(state)
    bar.show(clean)
    thumbs.show(clean)
  })
  ipcMain.on('bar:lyrics', (event, lines: unknown) => {
    if (mine(event)) bar.lyrics(cleanLines(lines))
  })
  handle('bar:reset', () => {
    bar.reset()
    return null
  })
  ipcMain.on('window:do', (event, what: unknown) => {
    if (!mine(event)) return
    if (what === 'minimize') window.minimize()
    else if (what === 'maximize') window.isMaximized() ? window.unmaximize() : window.maximize()
    else if (what === 'close') window.close()
  })
  ipcMain.on('window:fullscreen', (event, on: unknown) => {
    if (mine(event)) window.setFullScreen(on === true)
  })
}
