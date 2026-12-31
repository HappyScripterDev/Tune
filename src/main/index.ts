import { join, resolve } from 'node:path'
import { sharePart } from '@shared/links'
import { app, BrowserWindow, dialog, ipcMain, protocol, session, shell } from 'electron'
import { Accounts } from './accounts'
import { Bar } from './bar'
import { Discord } from './discord'
import { registerIpc } from './ipc'
import { LocalFiles } from './local'
import { youtube } from './music/youtube'
import { PlayerWindow } from './playerWindow'
import { serve } from './protocol'
import { Store } from './store'
import { Thumbs } from './thumbs'
import { TrayIcon } from './tray'
import { Updates } from './updates'

protocol.registerSchemesAsPrivileged([{ scheme: 'kulisse', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
app.setAppUserModelId('app.kulisse.desktop')
// The app used to be called Kulisse. Folder and app ID stay, so playlists and shortcuts survive the new name.
app.setPath('userData', process.env.KULISSE_DATA ? resolve(process.env.KULISSE_DATA) : join(app.getPath('appData'), 'kulisse'))

const root = resolve(import.meta.dirname, '../renderer')
const preload = resolve(import.meta.dirname, '../preload')
const page = (name: string): string => (process.env.ELECTRON_RENDERER_URL ? `${process.env.ELECTRON_RENDERER_URL}/${name}` : `kulisse://app/${name}`)

let main: BrowserWindow | undefined

/** Browsers start Tune with the clicked tune:// link as an argument */
const linkIn = (args: string[]): string | undefined => args.find((a) => a.startsWith('tune://') && sharePart(a))
let link = linkIn(process.argv)

async function start(): Promise<void> {
  const data = app.getPath('userData')
  const wallpaper = join(data, 'wallpaper')
  const store = new Store(data, app.getLocale().startsWith('de') ? 'de' : 'en')
  const accounts = new Accounts(data)
  const local = new LocalFiles(data)
  try {
    await accounts.load()
    await Promise.all([store.open(accounts.folder), local.load()])
  } catch {
    dialog.showErrorBox('Tune', `${app.getLocale().startsWith('de') ? 'Die Bibliothek lässt sich gerade nicht lesen. Schließe andere Programme, die sie benutzen, und starte Tune neu.' : 'The library cannot be read right now. Close other programs that use it and start Tune again.'}\n\n${data}`)
    return app.quit()
  }

  const playerSession = session.fromPartition('persist:player')
  serve(session.defaultSession, root, local, wallpaper)
  serve(playerSession, root, local, wallpaper)

  const window = new BrowserWindow({
    width: 1280, height: 720, minWidth: 960, minHeight: 600, show: false, frame: false, transparent: true, title: 'Tune',
    icon: join(root, 'icon.png'),
    webPreferences: { preload: join(preload, 'app.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  })
  main = window
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  window.webContents.on('will-navigate', (event) => event.preventDefault())

  const player = new PlayerWindow(playerSession, preload, page('player.html'), youtube, local, (event) => {
    if (!window.isDestroyed()) window.webContents.send('player:event', event)
  })
  // The only request allowed: the interface may listen to its own player, never to a microphone or screen
  let mute = false
  session.defaultSession.setPermissionRequestHandler((contents, permission, done) => done(contents === window.webContents && permission === 'display-capture'))
  session.defaultSession.setDisplayMediaRequestHandler((request, done) => {
    if (window.isDestroyed() || player.gone) return done(null)
    const frame = player.contents.mainFrame
    if (request.frame === window.webContents.mainFrame) done({ video: frame, audio: frame, enableLocalEcho: !mute })
    else done(null)
  })
  const tap = async (silent: boolean): Promise<void> => {
    mute = silent
    await window.webContents.executeJavaScript('window.kulisseTap()', true)
  }
  const bar = new Bar(window, preload, page('bar.html'), () => store.library.settings, (at) => {
    store.library.settings.barAt = at
    void store.save(store.library).catch(() => {})
  })
  const discord = new Discord()
  const thumbs = new Thumbs(window, root)
  const takeLink = (): string | undefined => {
    const taken = link
    link = undefined
    return taken
  }
  /** Lets the interface save its latest state. Before sign-in there is nothing to save. */
  const flush = (): Promise<void> => new Promise((done) => {
    if (!accounts.user || window.isDestroyed()) return done()
    const on = (event: Electron.IpcMainEvent): void => {
      if (event.sender === window.webContents) finish()
    }
    const finish = (): void => {
      ipcMain.off('app:flushed', on)
      done()
    }
    ipcMain.on('app:flushed', on)
    setTimeout(finish, 3000)
    window.webContents.send('app:flush')
  })
  const updates = new Updates((update) => {
    if (!window.isDestroyed()) window.webContents.send('update:changed', update)
  }, flush)
  registerIpc({ window, player, bar, thumbs, discord, takeLink, tap, music: youtube, store, local, wallpaper, accounts, updates, flush })

  const tell = (channel: string, value: boolean) => () => window.webContents.send(channel, value)
  window.on('enter-full-screen', tell('window:fullscreen', true))
  window.on('leave-full-screen', tell('window:fullscreen', false))
  for (const name of ['minimize', 'hide'] as const) window.on(name as 'minimize', tell('window:visible', false))
  for (const name of ['restore', 'show', 'maximize', 'focus'] as const) window.on(name as 'restore', tell('window:visible', true))
  window.on('maximize', tell('window:maximized', true))
  window.on('unmaximize', tell('window:maximized', false))
  window.once('ready-to-show', () => {
    if (!process.env.KULISSE_TEST) return window.show()
    // Tests must not take anybody's focus
    window.setPosition(-5000, 0)
    window.showInactive()
  })
  // Save the latest state first, then close
  let quitting = false
  let closing = false
  const tray = new TrayIcon(window, join(root, 'icon.png'), () => app.quit())
  app.on('before-quit', () => (quitting = true))
  window.on('close', (event) => {
    event.preventDefault()
    window.hide()
    if (!quitting && accounts.user && store.library.settings.tray) return tray.show(store.library.settings.language)
    if (closing) return
    closing = true
    void flush().then(() => !window.isDestroyed() && window.destroy())
  })
  window.on('closed', () => {
    tray.remove()
    bar.destroy()
    discord.close()
    player.destroy()
    app.quit()
  })
  await window.loadURL(page('index.html'))
  updates.start()
}

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', (_event, args) => {
    link = linkIn(args) ?? link
    if (link) main?.webContents.send('share:new')
    if (main?.isMinimized()) main.restore()
    else main?.show()
    main?.focus()
  })
  // Shared links open in Tune. Tests must not change that for the whole PC.
  if (app.isPackaged && !process.env.KULISSE_TEST) app.setAsDefaultProtocolClient('tune')
  void app.whenReady().then(start)
} else {
  app.quit()
}
