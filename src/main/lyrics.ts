import { parseLrc, parseLyricsfile } from '@shared/lyrics'
import { similarity } from '@shared/match'
import type { LyricsData, Track } from '@shared/types'
import { parse } from 'yaml'
import { request } from './http'

interface Entry { trackName: string; artistName: string; duration: number; instrumental: boolean; hasWordSync?: boolean; plainLyrics?: string | null; syncedLyrics?: string | null; lyricsfile?: string | null }

const cache = new Map<string, LyricsData>()

export function pickLyrics(track: Pick<Track, 'title' | 'artists' | 'duration'>, entries: Entry[]): LyricsData {
  const fits = entries.filter((e) => {
    const near = !track.duration || Math.abs(e.duration - track.duration) <= 3
    return near && similarity(track, { title: e.trackName, artists: [{ name: e.artistName }], duration: e.duration }) > 0.5
  })
  const word = fits.find((e) => e.hasWordSync && e.lyricsfile)
  if (word) {
    try {
      const lines = parseLyricsfile(parse(word.lyricsfile!))
      if (lines.length > 0) return { kind: 'synced', lines, wordSync: lines.some((l) => l.words) }
    } catch {
      // File unreadable: carry on with line timings
    }
  }
  const synced = fits.find((e) => e.syncedLyrics)
  if (synced) return { kind: 'synced', lines: parseLrc(synced.syncedLyrics!), wordSync: false }
  // Without timestamps the length may differ
  const plain = fits.find((e) => e.plainLyrics) ?? entries.find((e) => e.plainLyrics && similarity(track, { title: e.trackName, artists: [{ name: e.artistName }], duration: track.duration }) > 0.8)
  if (plain) return { kind: 'plain', text: plain.plainLyrics! }
  return fits.some((e) => e.instrumental) ? { kind: 'instrumental' } : { kind: 'none' }
}

export async function lyrics(track: Track): Promise<LyricsData> {
  const hit = cache.get(track.id)
  if (hit) return hit
  const title = track.title.replace(/\s*[([](feat|ft|with)\b.*?[)\]]/i, '')
  const query = new URLSearchParams({ track_name: title, ...(track.artists[0] ? { artist_name: track.artists[0].name } : {}) })
  const res = await request(`https://lrclib.net/api/search?${query}`)
  const entries = res.ok ? ((await res.json()) as Entry[]) : []
  const found = pickLyrics(track, Array.isArray(entries) ? entries : [])
  if (res.ok) cache.set(track.id, found)
  return found
}
