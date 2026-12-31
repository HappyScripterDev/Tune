import { parseLink, sharePart } from '@shared/links'
import type { Mix, Track } from '@shared/types'
import { errorText, texts } from './i18n'
import { useLibrary } from './state/library'
import { refreshNow } from './state/sync'
import { canShare, openShared, share } from './share'
import { usePlayer } from './state/player'
import { mixAgain } from './state/mixes'
import { type MenuItem, useUi } from './state/ui'

export function askNewPlaylist(tracks: Track[] = []): void {
  const t = texts()
  useUi.getState().set({ dialog: { title: t.newPlaylist, input: { label: t.playlistName, value: '' }, confirm: t.create, run: (name) => {
    const id = useLibrary.getState().createPlaylist(name, tracks)
    if (tracks.length > 0) useUi.getState().say(t.addedTo(name))
    else useUi.getState().go({ view: 'list', id })
  } } })
}
export function askRename(id: string, name: string): void {
  const t = texts()
  useUi.getState().set({ dialog: { title: t.rename, input: { label: t.playlistName, value: name }, confirm: t.save, run: (title) => useLibrary.getState().editPlaylist(id, (p) => ({ ...p, title })) } })
}
export function askRemove(id: string, name: string): void {
  const t = texts()
  useUi.getState().set({ dialog: { title: t.removeQuestion(name), detail: t.removeDetail, confirm: t.remove, danger: true, run: () => {
    const { routes, back } = useUi.getState()
    const top = routes.at(-1)
    if (top?.view === 'list' && top.id === id) back()
    useLibrary.getState().removePlaylist(id)
  } } })
}

export const shareItem = (title: string, tracks: Track[], id?: string): MenuItem[] => (canShare(tracks) ? [{ label: texts().share, run: () => void share(title, tracks, id) }] : [])

export async function saveBackup(id?: string): Promise<void> {
  const r = await window.kulisse.backup.save(id)
  if (!r.ok) useUi.getState().say(errorText(r.code))
  else if (r.value) useUi.getState().say(texts().backupSaved)
}
export async function openBackup(): Promise<void> {
  const r = await window.kulisse.backup.open()
  if (!r.ok) return useUi.getState().say(errorText(r.code))
  if (r.value) useUi.getState().say(texts().backupLoaded(useLibrary.getState().addBackup(r.value)))
}

/** What you can do with your own playlist, the same on the stage and in the list */
export function ownMenu(id: string, title: string): MenuItem[] {
  const t = texts()
  const { playlists, editPlaylist } = useLibrary.getState()
  const list = playlists.find((p) => p.id === id)
  return [
    ...shareItem(title, list?.tracks ?? [], id),
    ...(list?.link ? [
      { label: t.refreshNow, run: () => void refreshNow(id, title) },
      { label: t.refreshStop, run: () => editPlaylist(id, ({ link: _link, known: _known, ...p }) => p) },
    ] : []),
    { label: t.backupOne, run: () => void saveBackup(id) },
    { label: t.rename, run: () => askRename(id, title) },
    { label: t.remove, danger: true, run: () => askRemove(id, title) },
  ]
}

export const mixTitle = (mix: Mix): string => {
  const t = texts()
  return mix.kind === 'genre' ? t.mixGenre(t.genres[mix.name] ?? mix.name) : mix.kind === 'artist' ? t.mixArtist(mix.name) : mix.kind === 'discover' ? t.mixDiscover : t.mixFavourites
}
/** A mixtape changes every day. Saved as a playlist it stays. */
export function mixMenu(mix: Mix): MenuItem[] {
  const t = texts()
  const { say } = useUi.getState()
  return [
    ...shareItem(mixTitle(mix), mix.tracks),
    { label: t.mixSave, run: () => {
      const name = mixTitle(mix)
      useLibrary.getState().createPlaylist(name, mix.tracks)
      say(t.recapSaved(name))
    } },
    { label: t.mixAgain, run: () => {
      say(t.mixing)
      void mixAgain().then((done) => say(done ? t.mixed : t.mixFailed))
    } },
  ]
}

export function addToPlaylist(id: string, tracks: Track[]): void {
  const t = texts()
  const list = useLibrary.getState().playlists.find((p) => p.id === id)
  if (!list) return
  const fresh = tracks.filter((n) => !list.tracks.some((o) => o.id === n.id))
  if (fresh.length > 0) useLibrary.getState().editPlaylist(id, (p) => ({ ...p, tracks: [...p.tracks, ...fresh] }))
  useUi.getState().say(fresh.length > 0 ? t.addedTo(list.title) : t.alreadyIn(list.title))
}
export const playlistMenu = (tracks: Track[]): MenuItem[] => [
  { label: texts().newPlaylist, run: () => askNewPlaylist(tracks) },
  ...useLibrary.getState().playlists.map((p) => ({ label: p.title, run: () => addToPlaylist(p.id, tracks) })),
]

export function trackMenu(track: Track, extra: MenuItem[] = []): MenuItem[] {
  const t = texts()
  const { likes, toggleLike } = useLibrary.getState()
  const { go, say } = useUi.getState()
  const artist = track.artists.find((a) => a.id)
  return [
    { label: t.playNext, run: () => usePlayer.getState().add([track], 'next') },
    { label: t.addQueue, run: () => { usePlayer.getState().add([track], 'end'); say(t.addedQueue) } },
    { label: t.addPlaylist, run: () => {}, items: playlistMenu([track]) },
    { label: likes.some((l) => l.id === track.id) ? t.unlike : t.like, run: () => toggleLike(track) },
    ...shareItem(track.title, [track]),
    ...(track.album?.id ? [{ label: t.toAlbum, run: () => go({ view: 'list', id: `yt:${track.album!.id}` }) }] : []),
    ...(artist ? [{ label: t.toArtist, run: () => go({ view: 'list', id: `yt:${artist.id}` }) }] : []),
    ...extra,
  ]
}

export function moveTrack(id: string, index: number, by: number): boolean {
  const list = useLibrary.getState().playlists.find((p) => p.id === id)
  const to = index + by
  if (!list || to < 0 || to >= list.tracks.length) return false
  const tracks = list.tracks.toSpliced(index, 1).toSpliced(to, 0, list.tracks[index]!)
  useLibrary.getState().editPlaylist(id, (p) => ({ ...p, tracks }))
  return true
}

export async function addFolder(): Promise<void> {
  const r = await window.kulisse.local.addFolder()
  if (r.ok && r.value) {
    const { settings, set } = useLibrary.getState()
    if (!settings.folders.includes(r.value)) set({ folders: [...settings.folders, r.value] })
  }
}

/** A copied music link opens the import anywhere in the app. */
export function pasteLink(event: ClipboardEvent): void {
  if (event.target instanceof HTMLInputElement) return
  const url = event.clipboardData?.getData('text') ?? ''
  if (sharePart(url)) openShared(url)
  else if (parseLink(url)) useUi.getState().go({ view: 'import', url: url.trim() })
}
