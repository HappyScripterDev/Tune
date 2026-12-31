import type { BarAction, KulisseApi, PlayerEvent, Update } from '@shared/types'
import { contextBridge, ipcRenderer } from 'electron'

const listen = <T>(channel: string, listener: (value: T) => void): (() => void) => {
  const wrapped = (_event: unknown, value: T): void => listener(value)
  ipcRenderer.on(channel, wrapped)
  return () => ipcRenderer.off(channel, wrapped)
}

const api: KulisseApi = {
  account: {
    state: () => ipcRenderer.invoke('account:state'),
    register: (email, password, name) => ipcRenderer.invoke('account:register', email, password, name),
    login: (email, password) => ipcRenderer.invoke('account:login', email, password),
    logout: () => ipcRenderer.invoke('account:logout'),
    password: (old, next) => ipcRenderer.invoke('account:password', old, next),
  },
  system: {
    autostart: () => ipcRenderer.invoke('system:autostart'),
    setAutostart: (on) => ipcRenderer.invoke('system:set-autostart', on),
    openData: () => ipcRenderer.invoke('system:open-data'),
  },
  update: {
    state: () => ipcRenderer.invoke('update:state'),
    check: () => ipcRenderer.invoke('update:check'),
    run: () => ipcRenderer.invoke('update:run'),
    onChange: (listener) => listen<Update | null>('update:changed', listener),
  },
  music: {
    search: (query, kind) => ipcRenderer.invoke('music:search', query, kind),
    collection: (id) => ipcRenderer.invoke('music:collection', id),
    home: () => ipcRenderer.invoke('music:home'),
    related: (track) => ipcRenderer.invoke('music:related', track),
    genre: (artist) => ipcRenderer.invoke('music:genre', artist),
  },
  importLink: (url) => ipcRenderer.invoke('import', url),
  share: {
    copy: (title, tracks, id) => ipcRenderer.invoke('share:copy', title, tracks, id),
    take: () => ipcRenderer.invoke('share:take'),
    onNew: (listener) => listen<undefined>('share:new', listener),
  },
  lyrics: (track) => ipcRenderer.invoke('lyrics', track),
  palette: (cover) => ipcRenderer.invoke('palette', cover),
  library: { load: () => ipcRenderer.invoke('library:load'), save: (library) => ipcRenderer.invoke('library:save', library), onFlush: (run) => void ipcRenderer.on('app:flush', () => void run().finally(() => ipcRenderer.send('app:flushed'))) },
  session: { load: () => ipcRenderer.invoke('session:load'), save: (session) => ipcRenderer.invoke('session:save', session) },
  backup: { save: (id) => ipcRenderer.invoke('backup:save', id), open: () => ipcRenderer.invoke('backup:open') },
  discord: { show: (id, presence) => ipcRenderer.invoke('discord:show', id, presence) },
  local: { addFolder: () => ipcRenderer.invoke('local:add'), scan: () => ipcRenderer.invoke('local:scan') },
  wallpaper: { choose: () => ipcRenderer.invoke('wallpaper:choose'), clear: () => ipcRenderer.invoke('wallpaper:clear') },
  player: {
    load: (track, key, volume, fade, level) => ipcRenderer.invoke('player:load', track, key, volume, fade, level),
    find: (track) => ipcRenderer.invoke('player:find', track),
    command: (command) => ipcRenderer.send('player:do', command),
    onEvent: (listener) => listen<PlayerEvent>('player:event', listener),
  },
  sound: { tap: (mute) => ipcRenderer.invoke('sound:tap', mute) },
  bar: { show: (state) => ipcRenderer.send('bar:state', state), lyrics: (lines) => ipcRenderer.send('bar:lyrics', lines), reset: () => ipcRenderer.invoke('bar:reset'), onAction: (listener) => listen<BarAction>('bar:action', listener) },
  window: {
    minimize: () => ipcRenderer.send('window:do', 'minimize'),
    toggleMaximize: () => ipcRenderer.send('window:do', 'maximize'),
    close: () => ipcRenderer.send('window:do', 'close'),
    onMaximized: (listener) => listen('window:maximized', listener),
    setFullscreen: (on) => ipcRenderer.send('window:fullscreen', on),
    onFullscreen: (listener) => listen('window:fullscreen', listener),
    onVisible: (listener) => listen('window:visible', listener),
  },
}

contextBridge.exposeInMainWorld('kulisse', api)
