import { parseLink } from '@shared/links'
import type { ErrorCode, Track } from '@shared/types'
import { errorText, texts } from '../i18n'
import { useLibrary } from './library'
import { useUi } from './ui'

const EVERY = 6 * 3600 * 1000

/** Alben und einzelne Songs bekommen keine neuen Titel */
export const isLiving = (url: string, tracks: Track[]): boolean => {
  const link = parseLink(url)
  return link?.source === 'soundcloud' ? tracks.length > 1 : link?.kind === 'playlist'
}

/** Haengt neue Titel an. Selbst geloeschte kommen nicht wieder, und geloescht wird hier nie. */
async function refresh(id: string): Promise<{ added: number } | { code: ErrorCode }> {
  const link = useLibrary.getState().playlists.find((p) => p.id === id)?.link
  if (!link) return { added: 0 }
  const r = await window.kulisse.importLink(link)
  if (!r.ok) return { code: r.code }
  const list = useLibrary.getState().playlists.find((p) => p.id === id)
  if (!list?.link) return { added: 0 }
  const known = new Set([...(list.known ?? []), ...list.tracks.map((t) => t.id)])
  const fresh = r.value.tracks.filter((t) => !known.has(t.id))
  if (fresh.length > 0) useLibrary.getState().editPlaylist(id, (p) => ({ ...p, tracks: [...p.tracks, ...fresh], known: [...known, ...fresh.map((t) => t.id)] }))
  return { added: fresh.length }
}

export async function refreshNow(id: string, title: string): Promise<void> {
  const r = await refresh(id)
  useUi.getState().say('code' in r ? errorText(r.code) : r.added > 0 ? texts().newTracks(r.added, title) : texts().nothingNew(title))
}

export function initSync(): void {
  const all = async (): Promise<void> => {
    for (const { id, title, link } of useLibrary.getState().playlists) {
      if (!link) continue
      const r = await refresh(id)
      // Ohne Netz oder bei gebremster Suche haben auch die anderen keine Chance
      if ('code' in r && (r.code === 'offline' || r.code === 'throttled')) return
      if ('added' in r && r.added > 0) useUi.getState().say(texts().newTracks(r.added, title))
      await new Promise((go) => setTimeout(go, 2000))
    }
  }
  setTimeout(() => void all(), 6000)
  setInterval(() => void all(), EVERY)
}
