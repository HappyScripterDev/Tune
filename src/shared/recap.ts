import type { Heard, Track, YearStats } from './types'

/** Ein Rueckblick reicht vom 1. Dezember bis zum 30. November, damit er am 1. Dezember fertig ist und kein Tag fehlt. */
export const recapYear = (now: Date): number => now.getFullYear() + (now.getMonth() === 11 ? 1 : 0)
/** Im Dezember und Januar liegt der Rueckblick auf der Startseite */
export const recapDue = (now: Date): number | null => (now.getMonth() === 11 ? now.getFullYear() : now.getMonth() === 0 ? now.getFullYear() - 1 : null)

export function addListening(stats: YearStats[], track: Track, seconds: number, plays: number, now: Date): YearStats[] {
  const year = recapYear(now)
  const old = stats.find((s) => s.year === year)?.tracks ?? []
  const at = old.findIndex((h) => h.track.id === track.id)
  const tracks = at === -1 ? [...old, { track, plays, seconds }] : old.with(at, { track, plays: old[at]!.plays + plays, seconds: old[at]!.seconds + seconds })
  return [...stats.filter((s) => s.year === year - 1), { year, tracks }]
}

export interface TopArtist { name: string; seconds: number; plays: number; cover?: string }
export interface Recap { year: number; minutes: number; songs: Heard[]; artists: TopArtist[]; different: number }

export function recapOf({ year, tracks }: YearStats): Recap | null {
  const songs = tracks.filter((h) => h.plays > 0).sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
  if (songs.length === 0) return null
  const artists = new Map<string, TopArtist>()
  for (const { track, plays, seconds } of songs) {
    for (const { name } of track.artists) {
      const a = artists.get(name) ?? { name, seconds: 0, plays: 0, ...(track.cover ? { cover: track.cover } : {}) }
      artists.set(name, { ...a, seconds: a.seconds + seconds, plays: a.plays + plays })
    }
  }
  return { year, minutes: Math.round(tracks.reduce((sum, h) => sum + h.seconds, 0) / 60), songs, different: songs.length, artists: [...artists.values()].sort((a, b) => b.seconds - a.seconds) }
}
