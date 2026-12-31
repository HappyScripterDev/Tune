import type { Update } from '@shared/types'
import { create } from 'zustand'

export const useUpdate = create<{ current: string; next: Update | null }>()(() => ({ current: '', next: null }))

export async function initUpdates(): Promise<void> {
  window.kulisse.update.onChange((next) => useUpdate.setState({ next }))
  useUpdate.setState(await window.kulisse.update.state())
}
