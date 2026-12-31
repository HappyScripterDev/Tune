import type { Collection, CollectionDetail, SearchKind, SearchResult, Track } from '@shared/types'
import { Innertube, Log } from 'youtubei.js'
import { AppError } from '../errors'
import { request } from '../http'
import { allTracks } from './pages'
import { parseQueue } from './queue'
import type { MusicSource } from './source'

Log.setLevel(Log.Level.NONE)

const HOUR = 3_600_000
const PAUSE = 600_000
/** YouTube allows no more in one playlist */
const MAX_TRACKS = 5000

let pausedUntil = 0
const release = (): void => {
  running--
  waiting.shift()?.()
}
let running = 0
const waiting: (() => void)[] = []

/** Two requests at a time at most. If Google throttles, the source rests for ten minutes. */
const politeFetch: typeof fetch = async (input, init) => {
  if (Date.now() < pausedUntil) throw new AppError('throttled')
  if (running >= 2) await new Promise<void>((go) => waiting.push(go))
  running++
  if (Date.now() < pausedUntil) {
    release()
    throw new AppError('throttled')
  }
  try {
    const req = new Request(input, init)
    const body = req.method === 'GET' ? undefined : await req.arrayBuffer()
    const res = await request(req.url, { method: req.method, headers: req.headers, body, ...(init?.signal ? { signal: init.signal } : {}) })
    if (res.status === 403 || res.status === 429) {
      pausedUntil = Date.now() + PAUSE
      throw new AppError('throttled')
    }
    return res
  } finally {
    release()
  }
}

let client: Promise<Innertube> | undefined
const innertube = (): Promise<Innertube> => {
  // No player script: Tune only reads the catalogue and decrypts nothing.
  // No self-made session: with one, YouTube repeats the first page of long playlists forever.
  client ??= Innertube.create({ retrieve_player: false, fetch: politeFetch }).catch((error) => {
    client = undefined
    throw error
  })
  return client
}

const cache = new Map<string, { until: number; value: Promise<unknown> }>()
const cached = <T>(key: string, load: () => Promise<T>): Promise<T> => {
  const hit = cache.get(key)
  if (hit && hit.until > Date.now()) return hit.value as Promise<T>
  if (cache.size > 300) cache.delete(cache.keys().next().value!)
  const value = load()
  cache.set(key, { until: Date.now() + HOUR, value })
  value.catch(() => cache.delete(key))
  return value
}

// YouTube's answers change shape often. That is why every field is read one by one and carefully.
// biome-ignore lint: any on purpose
type Any = any
const text = (v: Any): string => raw(v).replace(/^N\/A$/, '')
const raw = (v: Any): string => (typeof v === 'string' ? v : (v?.text ?? (typeof v?.toString === 'function' && v.toString() !== '[object Object]' ? v.toString() : '')))
const thumb = (item: Any): string | undefined => {
  const all: Any[] = item?.thumbnail?.contents ?? item?.thumbnails ?? (Array.isArray(item?.thumbnail) ? item.thumbnail : [])
  const url: string | undefined = [...all].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url
  return url?.replace(/=w\d+-h\d+.*$/, '=w720-h720-l90-rj').replace(/=s\d+.*$/, '=s720').replace(/^\/\//, 'https://')
}
const people = (item: Any): { name: string; id?: string }[] =>
  (item.artists ?? item.authors ?? (item.author ? [item.author] : []))
    .map((a: Any) => ({ name: text(a.name ?? a), ...(a.channel_id?.startsWith?.('UC') ? { id: a.channel_id } : {}) }))
    .filter((a: { name: string }) => a.name && a.name !== 'N/A')

const toTrack = (item: Any, fallback?: { cover?: string; album?: Track['album']; artists?: Track['artists'] }): Track | null => {
  const ref = item?.id ?? item?.video_id
  const title = text(item?.title ?? item?.name)
  if (typeof ref !== 'string' || !/^[\w-]{11}$/.test(ref) || !title) return null
  const artists = people(item)
  const album = item.album?.name ? { name: text(item.album.name), ...(item.album.id ? { id: item.album.id } : {}) } : fallback?.album
  const cover = thumb(item) ?? fallback?.cover
  return {
    id: `youtube:${ref}`, source: 'youtube', ref, title,
    artists: artists.length > 0 ? artists : (fallback?.artists ?? []),
    duration: item.duration?.seconds ?? 0,
    ...(album ? { album } : {}), ...(cover ? { cover } : {}),
  }
}
const tracksOf = (items: Any, fallback?: Parameters<typeof toTrack>[1]): Track[] => [...(items ?? [])].flatMap((i) => toTrack(i, fallback) ?? [])

const toCollection = (item: Any): Collection | null => {
  const id = item?.id
  if (typeof id !== 'string') return null
  const kind = id.startsWith('MPRE') ? 'album' : id.startsWith('UC') ? 'artist' : /^(VL|PL|RDCLAK|OLAK)/.test(id) ? 'playlist' : null
  const title = text(item.title ?? item.name)
  if (!kind || !title) return null
  const cover = thumb(item)
  const by = people(item).map((a) => a.name).join(', ') || (kind === 'artist' ? '' : text(item.subtitle))
  return { id: `yt:${id}`, kind, title, subtitle: [by, kind === 'album' ? text(item.year) : ''].filter(Boolean).join(' · '), ...(cover ? { cover } : {}) }
}

async function playlist(id: string): Promise<CollectionDetail> {
  const yt = await innertube()
  const first: Any = await yt.music.getPlaylist(id)
  const head = first.header
  const read = (page: Any): Parameters<typeof allTracks>[0] => ({
    tracks: tracksOf(page.items ?? page.contents), ...(page.has_continuation ? { next: async () => read(await page.getContinuation()) } : {}),
  })
  const tracks = await allTracks(read(first), MAX_TRACKS)
  const cover = thumb(head) ?? tracks[0]?.cover
  return { id: `yt:${id}`, kind: 'playlist', title: text(head?.title) || 'Playlist', subtitle: text(head?.strapline_text_one ?? head?.author?.name), tracks, ...(cover ? { cover } : {}) }
}

async function album(id: string): Promise<CollectionDetail> {
  const page: Any = await (await innertube()).music.getAlbum(id)
  const title = text(page.header?.title)
  const cover = thumb(page.header)
  const by = text(page.header?.strapline_text_one)
  const tracks = tracksOf(page.contents, { cover, album: { name: title, id }, artists: by ? [{ name: by }] : [] })
  return { id: `yt:${id}`, kind: 'album', title, subtitle: by, tracks, ...(cover ? { cover } : {}) }
}

async function artist(id: string): Promise<CollectionDetail> {
  const page: Any = await (await innertube()).music.getArtist(id)
  const title = text(page.header?.title)
  const songs: Any = await page.getAllSongs().catch(() => undefined)
  const shelf = page.sections?.find((s: Any) => s.type === 'MusicShelf')
  const cover = thumb(page.header)
  return { id: `yt:${id}`, kind: 'artist', title, subtitle: '', tracks: tracksOf(songs?.contents ?? shelf?.contents), ...(cover ? { cover } : {}) }
}

const QUEUE = 100
/** One deleted video makes YouTube refuse the whole request. Halving finds it, `tries` keeps links full of nonsense short. */
async function queued(ids: string[], tries: { left: number }): Promise<Track[]> {
  if (ids.length === 0 || tries.left <= 0) return []
  try {
    const answer: Any = await (await innertube()).actions.execute('/music/get_queue', { videoIds: ids, client: 'YTMUSIC', parse: false })
    return parseQueue(answer.data)
  } catch (error) {
    if (error instanceof AppError) throw error
    tries.left--
    if (ids.length === 1) return []
    const half = Math.ceil(ids.length / 2)
    return [...await queued(ids.slice(0, half), tries), ...await queued(ids.slice(half), tries)]
  }
}

export const youtube: MusicSource = {
  search: (query, kind: SearchKind): Promise<SearchResult> =>
    cached(`search:${kind}:${query.toLowerCase()}`, async () => {
      const found: Any = await (await innertube()).music.search(query, { type: kind })
      if (kind === 'song') return { tracks: tracksOf(found.songs?.contents), collections: [] }
      const items = (kind === 'album' ? found.albums : found.artists)?.contents ?? []
      return { tracks: [], collections: items.flatMap((i: Any) => toCollection(i) ?? []) }
    }),
  collection: (id) =>
    cached(`collection:${id}`, async () => {
      const ref = id.slice(3)
      const found = await (ref.startsWith('MPRE') ? album(ref) : ref.startsWith('UC') ? artist(ref) : playlist(ref.replace(/^VL/, '')))
      // Keep the ID from the home page, otherwise the library does not recognise the playlist
      return { ...found, id }
    }),
  home: () =>
    cached('home', async () => {
      const feed: Any = await (await innertube()).music.getHomeFeed()
      return (feed.sections ?? []).flatMap((s: Any) => (s.contents ?? []).flatMap((i: Any) => toCollection(i) ?? []))
    }),
  related: (videoId) =>
    cached(`related:${videoId}`, async () => {
      const panel: Any = await (await innertube()).music.getUpNext(videoId, true)
      return tracksOf(panel.contents).filter((t) => t.ref !== videoId)
    }),
  track: (videoId) =>
    cached(`track:${videoId}`, async () => {
      const panel: Any = await (await innertube()).music.getUpNext(videoId, false)
      const found = tracksOf(panel.contents).find((t) => t.ref === videoId)
      if (!found) throw new AppError('not-found')
      return found
    }),
  tracks: async (videoIds) => {
    const tries = { left: 40 }
    const found: Track[] = []
    for (let i = 0; i < videoIds.length; i += QUEUE) found.push(...await queued(videoIds.slice(i, i + QUEUE), tries))
    return found
  },
  alternatives: (track) =>
    cached(`alt:${track.id}`, async () => {
      const found: Any = await (await innertube()).music.search(`${track.title} ${track.artists[0]?.name ?? ''}`, { type: 'video' })
      return tracksOf(found.videos?.contents).filter((t) => t.ref !== track.ref)
    }),
}
