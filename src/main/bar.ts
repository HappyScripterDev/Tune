import { join } from 'node:path'
import type { BarAction, BarState, LyricLine, Settings } from '@shared/types'
import { BrowserWindow, ipcMain, screen } from 'electron'

const WIDTH = 420
const HEIGHT = 76
/** With one line of lyrics below */
const TALL = 110
/** This close to the top centre the bar snaps into place */
const SNAP = 24
/** Tests stay off screen */
const AWAY = process.env.KULISSE_TEST ? 20000 : 0
const ACTIONS: BarAction[] = ['toggle', 'next', 'previous', 'like']
type Point = { x: number; y: number }

/** Small bar at the top of the screen while the main window is minimised */
export class Bar {
  private readonly window: BrowserWindow
  private state: BarState | null = null
  private open = false
  private tall = false
  private at: Point = { x: 0, y: 0 }
  private grabbed: Point | undefined
  private hiding: NodeJS.Timeout | undefined
  private shrinking: NodeJS.Timeout | undefined

  constructor(private readonly main: BrowserWindow, preload: string, url: string, private readonly settings: () => Settings, private readonly moved: (at: Point | null) => void) {
    this.window = new BrowserWindow({
      width: WIDTH, height: HEIGHT, show: false, frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false,
      // Never takes focus, so nobody is interrupted while typing
      focusable: false, skipTaskbar: true, alwaysOnTop: true, title: 'Tune',
      webPreferences: { preload: join(preload, 'bar.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
    })
    this.window.setAlwaysOnTop(true, 'pop-up-menu')
    this.window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    this.window.webContents.on('will-navigate', (event) => event.preventDefault())
    const mine = (event: Electron.IpcMainEvent): boolean => !this.window.isDestroyed() && event.senderFrame === this.window.webContents.mainFrame
    ipcMain.on('bar:do', (event, action: unknown) => {
      if (!mine(event)) return
      if (action === 'restore') {
        main.isVisible() ? main.restore() : main.show()
        main.focus()
      } else if (ACTIONS.includes(action as BarAction)) main.webContents.send('bar:action', action)
    })
    ipcMain.on('bar:move', (event, dx: unknown, dy: unknown, step: unknown) => {
      if (mine(event) && Number.isFinite(dx) && Number.isFinite(dy)) this.drag(dx as number, dy as number, step)
    })
    main.on('minimize', () => this.update())
    for (const name of ['restore', 'show', 'focus'] as const) main.on(name as 'restore', () => this.update())
    void this.window.loadURL(url)
  }

  show(state: BarState | null): void {
    this.state = state
    if (state && !this.window.isDestroyed()) this.window.webContents.send('bar:state', state)
    this.update()
  }

  lyrics(lines: LyricLine[] | null): void {
    if (this.window.isDestroyed()) return
    this.tall = !!lines && lines.length > 0
    clearTimeout(this.shrinking)
    // The window grows first and shrinks last, the bar moves inside it in between
    if (this.tall) this.place(this.at)
    else this.shrinking = setTimeout(() => !this.window.isDestroyed() && this.place(this.at), 260)
    this.window.webContents.send('bar:lyrics', this.tall ? lines : null)
  }

  /** Top centre of the screen Tune was on last */
  private home(): Point {
    const { x, y, width } = screen.getDisplayMatching(this.main.getNormalBounds()).workArea
    return { x: Math.round(x + (width - WIDTH) / 2), y }
  }

  /** Always stays on a screen completely, even if one is gone by now */
  private place(to: Point): void {
    const height = this.tall ? TALL : HEIGHT
    const area = screen.getDisplayNearestPoint({ x: Math.round(to.x + WIDTH / 2), y: Math.round(to.y + HEIGHT / 2) }).workArea
    const within = (v: number, from: number, room: number): number => Math.round(Math.min(from + room, Math.max(from, v)))
    this.at = { x: within(to.x, area.x, area.width - WIDTH), y: within(to.y, area.y, area.height - height) }
    // With a fixed size, otherwise the window grows with every step on scaled screens
    this.window.setBounds({ x: this.at.x - AWAY, y: this.at.y, width: WIDTH, height })
  }

  private drag(dx: number, dy: number, step: unknown): void {
    // A drag whose end got lost must not move the next one
    if (step === 'start' || !this.grabbed) this.grabbed = this.at
    this.place({ x: this.grabbed.x + dx, y: this.grabbed.y + dy })
    if (step !== 'end') return
    this.grabbed = undefined
    const area = screen.getDisplayNearestPoint(this.at).workArea
    const middle = Math.round(area.x + (area.width - WIDTH) / 2)
    if (Math.abs(this.at.x - middle) < SNAP && this.at.y - area.y < SNAP) this.place({ x: middle, y: area.y })
    this.moved(this.at)
  }

  private update(): void {
    if (this.window.isDestroyed()) return
    const { bar, barAt } = this.settings()
    const open = this.main.isMinimized() && this.state !== null && bar
    if (open === this.open) return
    this.open = open
    clearTimeout(this.hiding)
    this.grabbed = undefined
    if (open) this.place(barAt ?? this.home())
    // Only at the top edge it slides in, anywhere else it appears in place
    this.window.webContents.send('bar:open', open, this.at.y === screen.getDisplayNearestPoint(this.at).workArea.y)
    if (open) this.window.showInactive()
    else this.hiding = setTimeout(() => !this.window.isDestroyed() && this.window.hide(), 220)
  }

  reset(): void {
    this.moved(null)
    if (this.open) this.place(this.home())
  }

  destroy(): void {
    clearTimeout(this.hiding)
    clearTimeout(this.shrinking)
    if (!this.window.isDestroyed()) this.window.destroy()
  }
}
