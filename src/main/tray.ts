import type { Language } from '@shared/types'
import { type BrowserWindow, Menu, nativeImage, Tray } from 'electron'

const TEXT = {
  de: { open: 'Tune öffnen', toggle: 'Abspielen oder pausieren', next: 'Nächster Titel', quit: 'Beenden' },
  en: { open: 'Open Tune', toggle: 'Play or pause', next: 'Next track', quit: 'Quit' },
}

/** Icon next to the clock while the window is closed but the music goes on */
export class TrayIcon {
  private tray: Tray | undefined

  constructor(private readonly window: BrowserWindow, private readonly icon: string, private readonly quit: () => void) {
    window.on('show', () => this.remove())
  }

  show(language: Language): void {
    if (this.tray) return
    const t = TEXT[language]
    const send = (action: 'toggle' | 'next') => () => this.window.webContents.send('bar:action', action)
    const open = (): void => this.window.show()
    this.tray = new Tray(nativeImage.createFromPath(this.icon).resize({ width: 32, height: 32 }))
    this.tray.setToolTip('Tune')
    this.tray.on('click', open)
    // Linux often only shows the menu and never sends a click
    this.tray.setContextMenu(Menu.buildFromTemplate([
      { label: t.open, click: open }, { type: 'separator' },
      { label: t.toggle, click: send('toggle') }, { label: t.next, click: send('next') }, { type: 'separator' },
      { label: t.quit, click: this.quit },
    ]))
  }

  remove(): void {
    this.tray?.destroy()
    this.tray = undefined
  }
}
