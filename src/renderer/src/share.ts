import type { ImportResult, Track } from '@shared/types'
import { create } from 'zustand'
import { saveBackup } from './actions'
import { errorText, texts } from './i18n'
import { useUi } from './state/ui'

/** What somebody else shared. It only moves into the library when you save it. */
export const useShared = create<Pick<ImportResult, 'title' | 'tracks'>>()(() => ({ title: '', tracks: [] }))

/** Your own files exist only on your PC */
export const canShare = (tracks: Track[]): boolean => tracks.some((t) => t.source !== 'local')

/** Copies a link that holds the song or the whole list. `id`: album, artist or playlist from YouTube Music, or an own playlist. */
export async function share(title: string, tracks: Track[], id?: string): Promise<void> {
  const t = texts()
  const ui = useUi.getState()
  const r = await window.kulisse.share.copy(title, tracks, id?.startsWith('yt:') ? id : undefined)
  if (r.ok) return ui.say(r.value > 0 ? `${t.shared} ${t.shareLocal(r.value)}` : t.shared)
  if (r.code !== 'too-long' || !id?.startsWith('own:')) return ui.say(errorText(r.code))
  ui.set({ dialog: { title: t.shareBig, detail: t.shareBigDetail, confirm: t.backupOne, run: () => void saveBackup(id) } })
}

async function show(asked: Promise<{ ok: true; value: ImportResult | null } | { ok: false; code: Parameters<typeof errorText>[0] }>): Promise<void> {
  const r = await asked
  const ui = useUi.getState()
  if (!r.ok) return ui.say(errorText(r.code))
  if (!r.value) return
  const { id, title, tracks, missing } = r.value
  if (missing > 0) ui.say(texts().missing(missing))
  if (id) return ui.go({ view: 'list', id, title })
  useShared.setState({ title, tracks })
  ui.select('shared', 0)
  ui.go({ view: 'list', id: 'shared' })
}
export function openShared(url: string): void {
  useUi.getState().say(texts().shareOpening)
  void show(window.kulisse.importLink(url))
}

/** Links from the browser arrive in the main process, maybe before the interface was ready */
export function initShare(): void {
  const take = (): void => void show(window.kulisse.share.take())
  window.kulisse.share.onNew(take)
  take()
}
