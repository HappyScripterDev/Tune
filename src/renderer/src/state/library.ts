import { addListening } from '@shared/recap'
import type { Backup, Collection, Library, OwnPlaylist, Settings, Sound, Track } from '@shared/types'
import { cleanLibrary } from '@shared/validate'
import { create } from 'zustand'

interface Actions {
  init(library: Library): void
  toggleLike(track: Track): void
  toggleCollection(collection: Collection): boolean
  /** `link`: Quelle, aus der neue Titel nachkommen */
  createPlaylist(title: string, tracks?: Track[], link?: string): string
  editPlaylist(id: string, change: (p: OwnPlaylist) => OwnPlaylist): void
  removePlaylist(id: string): void
  heard(track: Track): void
  listened(track: Track, seconds: number, plays: number): void
  learnLevel(id: string, lufs: number): void
  /** Ein vorhandener Name wird ueberschrieben */
  saveProfile(name: string, sound: Sound): void
  removeProfile(id: string): void
  /** Ergaenzt nur, was fehlt, und sagt, wie viele Playlists neu sind */
  addBackup(backup: Backup): number
  /** Ergaenzt einen Titel ueberall, zum Beispiel um den gefundenen YouTube-Song */
  patchTrack(id: string, patch: Partial<Track>): void
  set(patch: Partial<Settings>): void
}

export const useLibrary = create<Library & Actions>()((set, get) => ({
  ...cleanLibrary(null),
  init: (library) => set(library),
  toggleLike: (track) => set((s) => ({ likes: s.likes.some((t) => t.id === track.id) ? s.likes.filter((t) => t.id !== track.id) : [track, ...s.likes] })),
  toggleCollection: ({ id, kind, title, subtitle, cover }) => {
    const has = get().albums.some((a) => a.id === id)
    set((s) => ({ albums: has ? s.albums.filter((a) => a.id !== id) : [{ id, kind, title, subtitle, ...(cover ? { cover } : {}) }, ...s.albums] }))
    return !has
  },
  createPlaylist: (title, tracks = [], link) => {
    const id = `own:${crypto.randomUUID()}`
    set((s) => ({ playlists: [{ id, title, tracks, createdAt: Date.now(), ...(link ? { link, known: tracks.map((t) => t.id) } : {}) }, ...s.playlists] }))
    return id
  },
  editPlaylist: (id, change) => set((s) => ({ playlists: s.playlists.map((p) => (p.id === id ? change(p) : p)) })),
  removePlaylist: (id) => set((s) => ({ playlists: s.playlists.filter((p) => p.id !== id) })),
  heard: (track) => set((s) => ({ history: [track, ...s.history.filter((t) => t.id !== track.id)].slice(0, 50) })),
  listened: (track, seconds, plays) => set((s) => ({ stats: addListening(s.stats, track, seconds, plays, new Date()) })),
  learnLevel: (id, lufs) => set((s) => ({ levels: { ...s.levels, [id]: Math.round(lufs * 10) / 10 } })),
  saveProfile: (name, sound) => set((s) => ({ profiles: [...s.profiles.filter((p) => p.name !== name), { id: crypto.randomUUID(), name, sound }] })),
  removeProfile: (id) => set((s) => ({ profiles: s.profiles.filter((p) => p.id !== id) })),
  addBackup: ({ likes, playlists }) => {
    const missing = (have: Track[], more: Track[]): Track[] => more.filter((t) => !have.some((h) => h.id === t.id))
    const fresh = playlists.filter((p) => !get().playlists.some((o) => o.id === p.id))
    set((s) => ({
      likes: [...s.likes, ...missing(s.likes, likes)],
      playlists: [...fresh, ...s.playlists.map((p) => {
        const other = playlists.find((o) => o.id === p.id)
        return other ? { ...p, tracks: [...p.tracks, ...missing(p.tracks, other.tracks)] } : p
      })],
    }))
    return fresh.length
  },
  patchTrack: (id, patch) => {
    const fix = (list: Track[]): Track[] => (list.some((t) => t.id === id) ? list.map((t) => (t.id === id ? { ...t, ...patch } : t)) : list)
    set((s) => ({ likes: fix(s.likes), history: fix(s.history), playlists: s.playlists.map((p) => ({ ...p, tracks: fix(p.tracks) })) }))
  },
  set: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
}))

const data = ({ likes, playlists, albums, history, profiles, stats, levels, genres, mixes, settings }: Library): Library => ({ version: 1, likes, playlists, albums, history, profiles, stats, levels, genres, mixes, settings })

/** Laeuft vor dem Schliessen, bevor die Bibliothek ein letztes Mal gespeichert wird */
export const beforeClose: (() => Promise<void> | void)[] = []

/** `onFail` sagt Bescheid, wenn sich nichts speichern laesst. Danach wird es weiter versucht. */
export async function initLibrary(onFail: () => void): Promise<void> {
  const { load, save, onFlush } = window.kulisse.library
  useLibrary.getState().init(await load())
  let timer: ReturnType<typeof setTimeout> | undefined
  let failed = false
  const store = async (): Promise<void> => {
    clearTimeout(timer)
    timer = undefined
    const result = await save(data(useLibrary.getState()))
    if (!result.ok) {
      if (!failed) onFail()
      timer ??= setTimeout(() => void store(), 5000)
    }
    failed = !result.ok
  }
  useLibrary.subscribe(() => (timer ??= setTimeout(() => void store(), 300)))
  onFlush(async () => {
    for (const run of beforeClose) await run()
    await store()
  })
}
