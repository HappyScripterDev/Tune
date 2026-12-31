import type { Track } from '@shared/types'
import { useLibrary } from './library'

let track: Track | undefined
let key = -1
let pending = 0
let total = 0
let counted = false
let last = 0

export function keepListening(plays = 0): void {
  if (track && (pending > 1 || plays > 0)) useLibrary.getState().listened(track, pending, plays)
  pending = 0
}

/** Zaehlt gehoerte Zeit fuer den Rueckblick. Als gehoert gilt ein Titel nach 30 Sekunden, ein kurzer nach der Haelfte. */
export function listen(now: Track, nowKey: number, duration: number): void {
  const at = performance.now()
  const step = (at - last) / 1000
  last = at
  if (nowKey !== key) {
    keepListening()
    ;[track, key, total, counted] = [now, nowKey, 0, false]
    return
  }
  // Nach einer Pause beginnt die Uhr neu
  if (step > 2) return
  pending += step
  total += step
  if (!counted && total >= Math.min(30, duration > 0 ? duration / 2 : 30)) {
    counted = true
    keepListening(1)
  } else if (pending >= 30) keepListening()
}
