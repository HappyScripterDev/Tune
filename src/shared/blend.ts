import type { Blend, Fade } from './types'

export const BLEND_MODES = ['off', 'in', 'fade', 'cross'] as const
export const BLEND_SECONDS = { min: 1, max: 12 }
export const defaultBlend: Blend = { mode: 'cross', seconds: 5 }

/** Wer selbst weiterschaltet, wartet nicht gern: dann reicht eine kurze Blende */
const SKIP = 1.2
/** So lange braucht ein neuer Titel etwa bis zum ersten Ton */
const HEAD_START = 1

/** `cross`: das Ende naht, beide laufen gleichzeitig. `end`: der alte Titel ist aus. `skip`: jemand hat umgeschaltet. */
export function fadeFor({ mode, seconds }: Blend, why: 'cross' | 'end' | 'skip'): Fade {
  if (mode === 'off') return { out: 0, in: 0, hold: false }
  if (why === 'cross') return { out: 0, in: seconds, hold: true }
  if (why === 'end') return { out: 0, in: mode === 'cross' ? 0 : seconds, hold: false }
  const short = Math.min(seconds, SKIP)
  return { out: short, in: short, hold: false }
}

/** Kurze Stuecke sollen nicht nur aus Blende bestehen */
export const blendLength = (seconds: number, duration: number): number => Math.min(seconds, duration / 3)

/** Ist es Zeit, den naechsten Titel ueber den laufenden zu legen? `known` ist die Laenge aus dem Katalog. */
export function crossDue({ mode, seconds }: Blend, time: number, duration: number, known: number, rate: number): boolean {
  // Meldet der Player eine viel kuerzere Laenge, laeuft gerade Werbung oder eine Hoerprobe
  if (mode !== 'cross' || duration <= 0 || duration < known * 0.6) return false
  const left = (duration - time) / rate
  return left > 0.3 && left <= blendLength(seconds, duration / rate) + HEAD_START
}

/** Lautstaerke am Titelende, wenn der alte Titel fuer sich ausklingt */
export function tailGain(seconds: number, left: number, length: number): number {
  const over = blendLength(seconds, length)
  return over > 0 && length > 0 && left < over ? Math.sin((Math.max(0, left) / over) * (Math.PI / 2)) : 1
}

/** Gleiche Leistung: zusammen bleiben beide Titel gleich laut. `p` laeuft von 0 bis 1. */
export const ramp = (from: number, to: number, p: number): number =>
  to > from ? from + (to - from) * Math.sin(p * (Math.PI / 2)) : to + (from - to) * Math.cos(p * (Math.PI / 2))
