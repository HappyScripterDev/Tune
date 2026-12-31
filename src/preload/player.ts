import type { PlayerCommand, PlayerEvent } from '@shared/types'
import { contextBridge, ipcRenderer } from 'electron'

const bridge = {
  ready: () => ipcRenderer.send('player:ready'),
  emit: (event: PlayerEvent) => ipcRenderer.send('player:event', event),
  onCommand: (run: (command: PlayerCommand) => void) => void ipcRenderer.on('player:command', (_event, command) => run(command)),
  onSounds: (run: (id: number, url: string) => void) => void ipcRenderer.on('player:sounds', (_event, id, url) => run(id, url)),
  sounds: (id: number, sounds: unknown[]) => ipcRenderer.send('player:sounds', id, sounds),
}
export type PlayerBridge = typeof bridge

contextBridge.exposeInMainWorld('bridge', bridge)
