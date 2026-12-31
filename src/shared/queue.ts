import type { Track } from './types'

export type Repeat = 'off' | 'all' | 'one'

export interface QueueItem {
  /** Derselbe Song darf mehrfach in der Schlange stehen */
  key: number
  track: Track
}

export interface Queue {
  items: QueueItem[]
  index: number
  repeat: Repeat
  shuffle: boolean
  /** Reihenfolge vor dem Mischen, als Schluessel */
  original: number[]
  nextKey: number
}

export const emptyQueue: Queue = { items: [], index: -1, repeat: 'off', shuffle: false, original: [], nextKey: 1 }

export const current = (q: Queue): QueueItem | undefined => q.items[q.index]

const toItems = (tracks: Track[], from: number): QueueItem[] => tracks.map((track, i) => ({ key: from + i, track }))

const mix = <T>(list: T[], random: () => number): T[] => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

export function start(q: Queue, tracks: Track[], index: number, random = Math.random): Queue {
  if (tracks.length === 0) return { ...q, items: [], index: -1, original: [] }
  const items = toItems(tracks, q.nextKey)
  const next = { ...q, items, index: Math.min(Math.max(index, 0), items.length - 1), original: items.map((i) => i.key), nextKey: q.nextKey + items.length, shuffle: false }
  return q.shuffle ? setShuffle(next, true, random) : next
}

/** Der laufende Titel bleibt in jedem Fall der laufende. */
export function setShuffle(q: Queue, on: boolean, random = Math.random): Queue {
  const now = current(q)
  if (!now) return { ...q, shuffle: on }
  if (on) {
    const rest = mix(q.items.filter((i) => i.key !== now.key), random)
    return { ...q, shuffle: true, original: q.items.map((i) => i.key), items: [now, ...rest], index: 0 }
  }
  const order = new Map(q.original.map((key, i) => [key, i]))
  const items = [...q.items].sort((a, b) => (order.get(a.key) ?? Infinity) - (order.get(b.key) ?? Infinity) || a.key - b.key)
  return { ...q, shuffle: false, items, index: items.findIndex((i) => i.key === now.key) }
}

/** `auto`: der Titel ist zu Ende gelaufen. `skip`: jemand hat Weiter gedrueckt. */
export function next(q: Queue, why: 'auto' | 'skip'): Queue | null {
  if (q.items.length === 0) return null
  if (why === 'auto' && q.repeat === 'one') return q
  if (q.index + 1 < q.items.length) return { ...q, index: q.index + 1 }
  return q.repeat === 'off' ? null : { ...q, index: 0 }
}

export function previous(q: Queue): Queue | null {
  if (q.items.length === 0) return null
  if (q.index > 0) return { ...q, index: q.index - 1 }
  return q.repeat === 'all' ? { ...q, index: q.items.length - 1 } : q
}

export function add(q: Queue, tracks: Track[], where: 'next' | 'end'): Queue {
  const items = toItems(tracks, q.nextKey)
  const at = where === 'next' ? q.index + 1 : q.items.length
  const keys = items.map((i) => i.key)
  const now = current(q)
  const origAt = where === 'next' && now ? q.original.indexOf(now.key) + 1 : q.original.length
  return {
    ...q,
    items: q.items.toSpliced(at, 0, ...items),
    original: q.original.toSpliced(origAt, 0, ...keys),
    index: q.index === -1 && items.length > 0 ? 0 : q.index,
    nextKey: q.nextKey + items.length,
  }
}

/** Wird der laufende Titel entfernt, rueckt der naechste an seine Stelle. */
export function remove(q: Queue, key: number): Queue {
  const at = q.items.findIndex((i) => i.key === key)
  if (at === -1) return q
  const items = q.items.toSpliced(at, 1)
  const index = at < q.index ? q.index - 1 : Math.min(q.index, items.length - 1)
  return { ...q, items, index, original: q.original.filter((k) => k !== key) }
}
