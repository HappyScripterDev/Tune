import { join, resolve } from 'node:path'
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
import { Updates } from './updates'

protocol.registerSchemesAsPrivileged([{ scheme: 'kulisse', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
app.setAppUserModelId('app.kulisse.desktop')
// Bis Version 1.1 hiess die App Kulisse. Ordner und App-Kennung bleiben, damit Playlists und Verknuepfungen den neuen Namen ueberstehen.
app.setPath('userData', process.env.KULISSE_DATA ? resolve(process.env.KULISSE_DATA) : join(app.getPath('appData'), 'kulisse'))

const root = resolve(import.meta.dirname, '../renderer')
const preload = resolve(import.meta.dirname, '../preload')
const page = (name: string): string => (process.env.ELECTRON_RENDERER_URL ? `${process.env.ELECTRON_RENDERER_URL}/${name}` : `kulisse://app/${name}`)

let main: BrowserWindow | undefined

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
    dialog.showErrorBox('Tune', `Die Bibliothek lässt sich gerade nicht lesen. Schließe andere Programme, die sie benutzen, und starte Tune neu.\n\n${data}`)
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
  // Einzige erlaubte Anfrage: die Oberflaeche darf den Ton des eigenen Players mithoeren, nie Mikrofon oder Bildschirm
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
  /** Laesst die Oberflaeche ihren letzten Stand sichern. Vor der Anmeldung gibt es nichts zu sichern. */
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
  registerIpc({ window, player, bar, discord, tap, music: youtube, store, local, wallpaper, accounts, updates, flush })

  const tell = (channel: string, value: boolean) => () => window.webContents.send(channel, value)
  window.on('enter-full-screen', tell('window:fullscreen', true))
  window.on('leave-full-screen', tell('window:fullscreen', false))
  for (const name of ['minimize', 'hide'] as const) window.on(name as 'minimize', tell('window:visible', false))
  for (const name of ['restore', 'show', 'maximize', 'focus'] as const) window.on(name as 'restore', tell('window:visible', true))
  window.on('maximize', tell('window:maximized', true))
  window.on('unmaximize', tell('window:maximized', false))
  window.once('ready-to-show', () => {
    if (!process.env.KULISSE_TEST) return window.show()
    // Tests duerfen niemandem den Fokus wegnehmen
    window.setPosition(-5000, 0)
    window.showInactive()
  })
  // Erst den letzten Stand sichern, dann schliessen
  window.once('close', (event) => {
    event.preventDefault()
    window.hide()
    void flush().then(() => !window.isDestroyed() && window.destroy())
  })
  window.on('closed', () => {
    bar.destroy()
    discord.close()
    player.destroy()
    app.quit()
  })
  await window.loadURL(page('index.html'))
  updates.start()
}

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (main?.isMinimized()) main.restore()
    main?.focus()
  })
  void app.whenReady().then(start)
} else {
  app.quit()
}
