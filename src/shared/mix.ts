import { plain } from './match'
import type { Library, Mix, Track } from './types'

/** Neue Mixtapes gibt es jeden Tag */
export const today = (now: Date): string => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

type Heard = Pick<Library, 'likes' | 'history' | 'stats' | 'playlists'>
export interface Taste { artist: string; score: number; tracks: Track[] }

/** Derselbe Song hat bei YouTube oft mehrere Kennungen und Fassungen wie „Slowed“. Ein Mixtape braucht nur eine davon. */
const songKey = (t: Track): string => `${plain(t.title.replace(/[([][^)\]]*[)\]]/g, ' ').replace(/\s[-–]\s.*$/, '')) || plain(t.title)}|${plain(t.artists[0]?.name ?? '')}`

/** Lieblingskuenstler mit ihren Songs, der liebste zuerst. Likes zaehlen am meisten, danach wie oft etwas lief. */
export function taste({ likes, history, stats, playlists }: Heard): Taste[] {
  const songs = new Map<string, { track: Track; score: number }>()
  const add = (track: Track, score: number): void => {
    const old = songs.get(songKey(track))
    songs.set(songKey(track), { track: old?.track ?? track, score: (old?.score ?? 0) + score })
  }
  for (const t of likes) add(t, 4)
  for (const y of stats) for (const h of y.tracks) if (h.plays > 0) add(h.track, Math.min(10, h.plays))
  for (const t of history) add(t, 1)
  for (const p of playlists) for (const t of p.tracks) add(t, 0.2)
  const artists = new Map<string, Taste>()
  for (const { track, score } of [...songs.values()].sort((a, b) => b.score - a.score)) {
    const artist = track.artists[0]?.name
    if (!artist) continue
    const old = artists.get(artist) ?? { artist, score: 0, tracks: [] }
    old.score += score
    old.tracks.push(track)
    artists.set(artist, old)
  }
  return [...artists.values()].sort((a, b) => b.score - a.score)
}

/** Musikrichtungen nach Beliebtheit. `genres` ordnet Kuenstlern ihre Richtung zu. */
export function topGenres(all: Taste[], genres: Record<string, string>): { genre: string; artists: Taste[] }[] {
  const groups = Map.groupBy(all.filter((a) => genres[a.artist]), (a) => genres[a.artist]!)
  const sum = (list: Taste[]): number => list.reduce((s, a) => s + a.score, 0)
  return [...groups].map(([genre, artists]) => ({ genre, artists })).sort((a, b) => sum(b.artists) - sum(a.artists))
}

/** Zufall, der fuer denselben Text gleich bleibt */
function dice(text: string): () => number {
  let a = 2166136261
  for (const c of text) a = Math.imul(a ^ c.codePointAt(0)!, 16777619)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function mixed<T>(list: T[], seed: string): T[] {
  const roll = dice(seed)
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(roll() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** `own`: schon bekannte Songs, `seeds`: dazu sucht YouTube Aehnliches */
export interface Plan extends Omit<Mix, 'tracks'> { own: Track[]; seeds: Track[] }

export function plan(all: Taste[], genres: Record<string, string>, seed: string): Plan[] {
  if (all.length === 0) return []
  const songs = all.flatMap((a) => a.tracks)
  /** Von jedem Kuenstler hoechstens ein Song als Ausgangspunkt */
  const seedsOf = (artists: Taste[], n: number, id: string): Track[] => mixed(artists.slice(0, n * 2), seed + id).slice(0, n).map((a) => mixed(a.tracks.slice(0, 5), seed + id)[0]!)
  const styles = topGenres(all, genres).slice(0, 2).map(({ genre, artists }): Plan => {
    const id = `mix:genre:${genre}`
    return { id, kind: 'genre', name: genre, own: artists.flatMap((a) => a.tracks), seeds: seedsOf(artists, 2, id) }
  })
  const stars = all.slice(0, 2).map((a): Plan => {
    const id = `mix:artist:${a.artist}`
    return { id, kind: 'artist', name: a.artist, own: a.tracks, seeds: seedsOf([a], 1, id) }
  })
  return [
    ...styles,
    { id: 'mix:discover', kind: 'discover', name: '', own: [], seeds: seedsOf(all, 3, 'discover') },
    ...stars,
    ...(songs.length >= 8 ? [{ id: 'mix:favourites', kind: 'favourites' as const, name: '', own: songs.slice(0, 40), seeds: [] }] : []),
  ]
}

const LENGTH = 30
const SHORTEST = 6

/** Mischt Bekanntes und Neues. Entdeckungen enthalten nur, was man noch nicht hat. */
export function assemble({ own, seeds: _seeds, ...mix }: Plan, related: Track[][], all: Taste[], seed: string): Mix | null {
  const known = new Set(all.flatMap((a) => a.tracks).map(songKey))
  const longest = Math.max(0, ...related.map((r) => r.length))
  const fresh = Array.from({ length: longest }, (_, i) => related.flatMap((r) => r[i] ?? [])).flat().filter((t) => mix.kind !== 'discover' || !known.has(songKey(t)))
  const old = mixed(own, seed + mix.id)
  const row = mix.kind === 'favourites' ? old : Array.from({ length: Math.max(old.length, fresh.length) }, (_, i) => [old[i], fresh[i * 2], fresh[i * 2 + 1]]).flat().filter((t) => t !== undefined)
  const seen = new Set<string>()
  const perArtist = new Map<string, number>()
  const tracks = row.filter((t) => {
    const artist = t.artists[0]?.name ?? ''
    const n = perArtist.get(artist) ?? 0
    if (seen.has(songKey(t)) || n >= (mix.kind === 'favourites' || artist === mix.name ? 8 : 3)) return false
    seen.add(songKey(t))
    perArtist.set(artist, n + 1)
    return true
  }).slice(0, LENGTH)
  return tracks.length >= SHORTEST ? { ...mix, tracks } : null
}
