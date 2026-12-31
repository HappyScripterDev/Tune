import type { Update } from '@shared/types'
import { app } from 'electron'
import electronUpdater from 'electron-updater'

const EVERY = 15 * 60 * 1000

/** New versions come from the GitHub releases. Download and install only start at the press of a button. */
export class Updates {
  now: Update | null = null
  private readonly updater = electronUpdater.autoUpdater

  constructor(private readonly tell: (update: Update | null) => void, private readonly flush: () => Promise<void>) {
    this.updater.autoDownload = false
    this.updater.autoInstallOnAppQuit = false
    this.updater.logger = null
    this.updater.on('update-available', ({ version }) => {
      if (this.now?.version !== version && !this.busy) this.set({ version, step: 'ready', percent: 0 })
    })
    this.updater.on('download-progress', ({ percent }) => this.now?.step === 'loading' && this.set({ ...this.now, percent: Math.round(percent) }))
    this.updater.on('error', () => this.busy && this.set({ ...this.now!, step: 'failed' }))
  }

  private get busy(): boolean {
    return this.now?.step === 'loading' || this.now?.step === 'installing'
  }
  private set(update: Update): void {
    this.now = update
    this.tell(update)
  }

  start(): void {
    if (!app.isPackaged) return
    void this.check()
    setInterval(() => void this.check(), EVERY).unref()
  }

  /** `false`: GitHub cannot be reached right now */
  async check(): Promise<boolean> {
    if (!app.isPackaged) return true
    if (this.busy) return true
    return this.updater.checkForUpdates().then(() => true, () => false)
  }

  async run(): Promise<void> {
    if (!this.now || this.busy) return
    this.set({ ...this.now, step: 'loading', percent: 0 })
    try {
      await this.updater.downloadUpdate()
    } catch {
      return this.set({ ...this.now, step: 'failed' })
    }
    this.set({ ...this.now, step: 'installing', percent: 100 })
    // Save first: the installer does not wait for Tune forever
    await this.flush()
    // On Linux the new version starts while this one is still closing, and would take itself for a second window
    app.releaseSingleInstanceLock()
    this.updater.quitAndInstall(true, true)
  }
}
