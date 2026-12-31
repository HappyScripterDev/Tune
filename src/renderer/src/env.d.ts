import type { KulisseApi } from '@shared/types'

declare global {
  interface Window {
    kulisse: KulisseApi
    /** Vom Hauptprozess aufgerufen, siehe sound/engine.ts */
    kulisseTap(): Promise<void>
  }
}
