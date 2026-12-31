import type { Sound, SoundProfile, Source } from './types'

export const BANDS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
export const TEMPO = { min: 0.5, max: 2 }
export const PITCH = 12
export const GAIN = 12

export const defaultSound: Sound = { tempo: 1, pitch: 0, linked: false, keep: true, reverb: false, room: 0.5, eq: false, gains: BANDS.map(() => 0) }

export const PRESETS = {
  flat: BANDS.map(() => 0),
  bass: [7, 6, 4.5, 2, 0, 0, 0, 0, 0, 0],
  treble: [0, 0, 0, 0, 0, 0, 1.5, 3.5, 5, 6],
  voice: [-4, -3, -1.5, 0, 2, 3.5, 3.5, 2, 0, -1],
  warm: [2, 3, 3.5, 2.5, 1, 0, -1, -2, -3, -4],
  club: [6, 5, 2.5, 0, -2, -1.5, 0, 2, 3.5, 4],
} satisfies Record<string, number[]>
export type Preset = keyof typeof PRESETS

const between = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))
const round = (v: number, step: number): number => Math.round(v / step) * step
export const toPitch = (tempo: number): number => 12 * Math.log2(tempo)
export const toTempo = (pitch: number): number => 2 ** (pitch / 12)

/** Gekoppelt wie bei einer Schallplatte: schneller heisst hoeher, und umgekehrt. */
export function withTempo(s: Sound, tempo: number): Sound {
  const next = between(round(tempo, 0.01), TEMPO.min, TEMPO.max)
  return { ...s, tempo: next, pitch: s.linked ? toPitch(next) : s.pitch }
}
export function withPitch(s: Sound, pitch: number): Sound {
  const next = between(round(pitch, 0.1), -PITCH, PITCH)
  return { ...s, pitch: next, tempo: s.linked ? toTempo(next) : s.tempo }
}
export const withLink = (s: Sound, linked: boolean): Sound => ({ ...s, linked, pitch: linked ? toPitch(s.tempo) : 0 })

export const starters: SoundProfile[] = [
  { id: 'slowed', name: 'Slowed + Hall', sound: { ...defaultSound, tempo: 0.85, pitch: toPitch(0.85), linked: true, reverb: true, room: 0.45 } },
  { id: 'nightcore', name: 'Nightcore', sound: { ...defaultSound, tempo: 1.25, pitch: toPitch(1.25), linked: true } },
]
/** „Für alle Titel behalten“ ist eine Gewohnheit, kein Klang, und gehoert darum nicht zum Profil */
export const sameSound = (a: Sound, b: Sound): boolean =>
  Math.abs(a.tempo - b.tempo) < 0.004 && Math.abs(a.pitch - b.pitch) < 0.04 && a.linked === b.linked && a.reverb === b.reverb && a.room === b.room && a.eq === b.eq && a.gains.every((g, i) => g === b.gains[i])

/** Eigene Dateien drehen Tempo und Tonhoehe schon im Player gemeinsam, dort bleibt nichts zu tun. */
export const shiftFor = (s: Sound, source: Source): number => (s.linked && source === 'local' ? 0 : s.pitch)

export const shapes = (s: Sound, source: Source): boolean =>
  Math.abs(shiftFor(s, source)) > 0.01 || (s.reverb && s.room > 0) || (s.eq && s.gains.some((g) => g !== 0))

/** Verstaerkung des Equalizers bei einer Frequenz in dB, fuer die gezeichnete Kurve */
export function response(gains: number[], f: number): number {
  const w = Math.log2(f)
  return gains.reduce((sum, g, i) => {
    const d = w - Math.log2(BANDS[i]!)
    if ((i === 0 && d < 0) || (i === gains.length - 1 && d > 0)) return sum + g
    return sum + g * Math.exp(-(d * d) / 0.72)
  }, 0)
}
