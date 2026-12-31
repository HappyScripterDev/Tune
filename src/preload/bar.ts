import type { BarAction, BarState, LyricLine } from '@shared/types'
import { contextBridge, ipcRenderer } from 'electron'

const bar = {
  onState: (run: (state: BarState) => void) => void ipcRenderer.on('bar:state', (_event, state) => run(state)),
  onLyrics: (run: (lines: LyricLine[] | null) => void) => void ipcRenderer.on('bar:lyrics', (_event, lines) => run(lines)),
  onOpen: (run: (open: boolean, top: boolean) => void) => void ipcRenderer.on('bar:open', (_event, open, top) => run(open, top)),
  act: (action: BarAction | 'restore') => ipcRenderer.send('bar:do', action),
  /** Distance from where the drag started */
  move: (dx: number, dy: number, step: 'start' | 'move' | 'end') => ipcRenderer.send('bar:move', dx, dy, step),
}
export type BarBridge = typeof bar

contextBridge.exposeInMainWorld('bar', bar)
