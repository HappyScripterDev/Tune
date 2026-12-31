import type { KulisseApi } from '@shared/types'

declare global {
  interface Window {
    kulisse: KulisseApi
    /** Called by the main process, see sound/engine.ts */
    kulisseTap(): Promise<void>
  }
}
