import type { Track } from './types'

export const plain = (s: string): string =>
  s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[([](feat|ft|featuring|with)\b[^)\]]*[)\]]/gu, ' ').replace(/\b(feat|ft|featuring)\b\.?.*$/u, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Fassungen, die man nicht untergeschoben bekommen will */
const VERSIONS = ['remix', 'live', 'cover', 'karaoke', 'instrumental', 'acoustic', 'sped up', 'slowed', 'nightcore', '8d', 'edit']
const versions = (s: string): string => VERSIONS.filter((v) => new RegExp(`\\b${v}\\b`, 'i').test(s)).join()

const words = (s: string): Set<string> => new Set(plain(s).split(' ').filter(Boolean))
const overlap = (a: Set<string>, b: Set<string>): number => {
  if (a.size === 0 || b.size === 0) return 0
  let hits = 0
  for (const w of a) if (b.has(w)) hits++
  return hits / Math.max(a.size, b.size)
}

type Wanted = Pick<Track, 'title' | 'artists' | 'duration'>

/** 0 = falsch, 1 = sicher derselbe Song */
export function similarity(wanted: Wanted, found: Wanted): number {
  if (versions(wanted.title) !== versions(found.title)) return 0
  const title = plain(wanted.title) === plain(found.title) ? 1 : overlap(words(wanted.title), words(found.title))
  const artist = overlap(words(wanted.artists.map((a) => a.name).join(' ')), words(found.artists.map((a) => a.name).join(' ')))
  const gap = wanted.duration && found.duration ? Math.abs(wanted.duration - found.duration) : 5
  const time = gap <= 3 ? 1 : gap <= 10 ? 0.7 : gap <= 25 ? 0.3 : 0
  if (title < 0.4 || artist === 0) return 0
  return title * 0.5 + artist * 0.25 + time * 0.25
}

export function bestMatch(wanted: Wanted, candidates: Track[]): Track | undefined {
  let best: Track | undefined
  let top = 0.55
  for (const c of candidates) {
    const score = similarity(wanted, c)
    if (score > top) [best, top] = [c, score]
  }
  return best
}
