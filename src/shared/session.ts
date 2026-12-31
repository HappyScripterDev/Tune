import { current, emptyQueue, type Queue } from './queue'
import type { Session } from './types'

/** Der Stand beim Schliessen. Schluessel gelten nur in einem Lauf, darum werden daraus Stellen in der Liste. */
export function pack(queue: Queue, time: number): Session {
  const at = new Map(queue.items.map((item, i) => [item.key, i]))
  return {
    tracks: queue.items.map((i) => i.track), index: queue.index, time: current(queue) ? time : 0, repeat: queue.repeat, shuffle: queue.shuffle,
    original: queue.original.flatMap((key) => at.get(key) ?? []),
  }
}

export function unpack({ tracks, index, original, repeat, shuffle }: Session): Queue {
  if (tracks.length === 0) return { ...emptyQueue, repeat, shuffle }
  return { items: tracks.map((track, i) => ({ key: i + 1, track })), index: Math.max(0, Math.min(index, tracks.length - 1)), repeat, shuffle, original: original.map((i) => i + 1), nextKey: tracks.length + 1 }
}
