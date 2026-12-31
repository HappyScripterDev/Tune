import type { Collection, ErrorCode, Track } from '@shared/types'
import { useMemo } from 'react'
import { create } from 'zustand'
import { useLoad } from '../hooks'
import { useT } from '../i18n'
import { mixTitle } from '../actions'
import { useShared } from '../share'
import { useLibrary } from '../state/library'
import { usePlayer } from '../state/player'

interface Files { tracks: Track[]; scanning: boolean; scan(): Promise<void> }
let again = false
export const useFiles = create<Files>()((set, get) => ({
  tracks: [], scanning: false,
  // Unchanged files come from the cache in the main process, so this may run often
  scan: async () => {
    if (get().scanning) return void (again = true)
    set({ scanning: true })
    do {
      again = false
      const r = await window.kulisse.local.scan()
      if (r.ok) set({ tracks: r.value })
    } while (again)
    set({ scanning: false })
  },
}))

export interface ListData {
  title: string
  subtitle: string
  cover?: string
  mosaic?: string[]
  tracks: Track[]
  loading: boolean
  error?: ErrorCode
  retry(): void
  /** Only for albums, artists and playlists from YouTube Music */
  collection?: Collection
}

export const mosaicOf = (tracks: Track[]): string[] => {
  const out = new Set<string>()
  for (const t of tracks) {
    if (t.cover) out.add(t.cover)
    if (out.size === 4) break
  }
  return [...out]
}

/** `hint` is the clicked cover with its title, so nothing is empty while loading */
export function useList(id: string, hint: { title?: string; cover?: string }): ListData {
  const t = useT()
  const likes = useLibrary((s) => s.likes)
  const own = useLibrary((s) => s.playlists.find((p) => p.id === id))
  const mix = useLibrary((s) => s.mixes.items.find((m) => m.id === id))
  const files = useFiles((s) => s.tracks)
  const shared = useShared()
  const queue = usePlayer((s) => s.queue.items)
  const remote = useLoad(id.startsWith('yt:') ? id : null, () => window.kulisse.music.collection(id))
  return useMemo((): ListData => {
    const none = (): void => {}
    const make = (title: string, tracks: Track[]): ListData => ({ title, subtitle: t.tracks(tracks.length), mosaic: mosaicOf(tracks), tracks, loading: false, retry: none })
    if (id === 'likes') return make(t.likes, likes)
    if (id === 'queue') return make(t.queue, queue.map((i) => i.track))
    if (id === 'shared') return make(shared.title, shared.tracks)
    if (id.startsWith('mix:')) return make(mix ? mixTitle(mix) : (hint.title ?? ''), mix?.tracks ?? [])
    if (id === 'local:all') return make(t.allFiles, files)
    if (id.startsWith('local:album:')) {
      const name = id.slice(12)
      return make(name || t.unknownAlbum, files.filter((f) => (f.album?.name ?? '') === name))
    }
    if (id.startsWith('own:')) {
      const list = make(own?.title ?? t.playlist, own?.tracks ?? [])
      return own?.link ? { ...list, subtitle: `${list.subtitle}, ${t.refreshes}` } : list
    }
    const { value, error, retry } = remote
    if (!value) return { title: hint.title ?? '', subtitle: '', cover: hint.cover, tracks: [], loading: !error, error, retry }
    return { title: value.title, subtitle: [value.subtitle, t.tracks(value.tracks.length)].filter(Boolean).join(' · '), cover: value.cover, tracks: value.tracks, loading: false, retry, collection: value }
  }, [id, t, likes, own, mix, files, shared, queue, remote.value, remote.error, remote.retry, hint.title, hint.cover])
}
