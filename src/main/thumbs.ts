import { join } from 'node:path'
import type { BarState } from '@shared/types'
import { type BrowserWindow, nativeImage, nativeTheme, screen } from 'electron'

const TEXT = {
  de: { previous: 'Vorheriger Titel', play: 'Abspielen', pause: 'Pause', next: 'Nächster Titel' },
  en: { previous: 'Previous track', play: 'Play', pause: 'Pause', next: 'Next track' },
}
const ICONS = ['previous', 'play', 'pause', 'next'] as const
type Icon = (typeof ICONS)[number]

/** Previous, play and next below the preview when the mouse rests on Tune in the Windows taskbar */
export class Thumbs {
  private readonly sheet: Electron.NativeImage
  private state: BarState | null = null
  private sent = ''

  constructor(private readonly window: BrowserWindow, root: string) {
    this.sheet = nativeImage.createFromPath(join(root, 'thumbs.png'))
    nativeTheme.on('updated', this.draw)
    window.once('closed', () => nativeTheme.off('updated', this.draw))
  }

  show(state: BarState | null): void {
    this.state = state
    this.draw()
  }

  private readonly draw = (): void => {
    if (process.platform !== 'win32' || this.window.isDestroyed()) return
    const { state } = this
    // The preview follows the taskbar colour, not the one for apps
    const dark = nativeTheme.shouldUseDarkColorsForSystemIntegratedUI
    // The bar sends its position all the time, the buttons only change with these
    const now = JSON.stringify(state && [state.playing, state.canSkip, state.language, dark])
    if (now === this.sent) return
    const t = TEXT[state?.language ?? 'en']
    // Electron refuses the whole call for the flag "enabled", which its documentation allows
    const button = (name: Icon, action: 'previous' | 'toggle' | 'next', enabled = true): Electron.ThumbarButton => ({
      icon: this.icon(name, dark), tooltip: t[name], flags: enabled ? [] : ['disabled'], click: () => this.window.webContents.send('bar:action', action),
    })
    if (this.window.setThumbarButtons(state ? [button('previous', 'previous'), button(state.playing ? 'pause' : 'play', 'toggle'), button('next', 'next', state.canSkip)] : [])) this.sent = now
  }

  /** The sheet is black, for a dark taskbar it turns white */
  private icon(name: Icon, dark: boolean): Electron.NativeImage {
    const size = Math.round(16 * screen.getPrimaryDisplay().scaleFactor)
    const { height } = this.sheet.getSize()
    const image = this.sheet.crop({ x: ICONS.indexOf(name) * height, y: 0, width: height, height }).resize({ width: size, height: size, quality: 'best' })
    if (!dark) return image
    const pixels = image.toBitmap()
    for (let i = 0; i < pixels.length; i += 4) pixels.fill(pixels[i + 3]!, i, i + 3)
    return nativeImage.createFromBitmap(pixels, { width: size, height: size })
  }
}
