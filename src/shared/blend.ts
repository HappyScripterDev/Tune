import type { Blend, Fade } from './types'

export const BLEND_MODES = ['off', 'in', 'fade', 'cross'] as const
export const BLEND_SECONDS = { min: 1, max: 12 }
export const defaultBlend: Blend = { mode: 'cross', seconds: 5 }

/** People who skip do not like to wait: a short fade is enough */
const SKIP = 1.2
/** A new track takes about this long until its first sound */
const HEAD_START = 1

/** `cross`: the end is near, both play at once. `end`: the old track is over. `skip`: somebody switched. */
export function fadeFor({ mode, seconds }: Blend, why: 'cross' | 'end' | 'skip'): Fade {
  if (mode === 'off') return { out: 0, in: 0, hold: false }
  if (why === 'cross') return { out: 0, in: seconds, hold: true }
  if (why === 'end') return { out: 0, in: mode === 'cross' ? 0 : seconds, hold: false }
  const short = Math.min(seconds, SKIP)
  return { out: short, in: short, hold: false }
}

/** Short pieces should not consist of nothing but fade */
export const blendLength = (seconds: number, duration: number): number => Math.min(seconds, duration / 3)

/** Is it time to lay the next track over the current one? `known` is the length from the catalogue. */
export function crossDue({ mode, seconds }: Blend, time: number, duration: number, known: number, rate: number): boolean {
  // If the player reports a much shorter length, an ad or a preview is running
  if (mode !== 'cross' || duration <= 0 || duration < known * 0.6) return false
  const left = (duration - time) / rate
  return left > 0.3 && left <= blendLength(seconds, duration / rate) + HEAD_START
}

/** Volume at the end of a track when the old one fades out on its own */
export function tailGain(seconds: number, left: number, length: number): number {
  const over = blendLength(seconds, length)
  return over > 0 && length > 0 && left < over ? Math.sin((Math.max(0, left) / over) * (Math.PI / 2)) : 1
}

/** Equal power: together both tracks stay equally loud. `p` runs from 0 to 1. */
export const ramp = (from: number, to: number, p: number): number =>
  to > from ? from + (to - from) * Math.sin(p * (Math.PI / 2)) : to + (from - to) * Math.cos(p * (Math.PI / 2))
