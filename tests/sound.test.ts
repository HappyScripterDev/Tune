import { PitchShifter } from '@shared/pitch'
import { BANDS, defaultSound, PRESETS, response, shapes, shiftFor, withLink, withPitch, withTempo } from '@shared/sound'
import { cleanBar, cleanLibrary } from '@shared/validate'
import { expect, test } from 'vitest'

const RATE = 48000
/** Ein Ton durch den Tonhoehen-Rechner, in Bloecken wie im Browser. Ohne den Anfang, der noch leer ist. */
function shift(semitones: number, hz: number): Float32Array {
  const shifter = new PitchShifter(RATE)
  shifter.ratio = 2 ** (semitones / 12)
  const out = new Float32Array(RATE * 2)
  for (let at = 0; at + 128 <= out.length; at += 128) {
    const block = Float32Array.from({ length: 128 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * hz * (at + i)) / RATE))
    const target = [new Float32Array(128), new Float32Array(128)]
    shifter.process([block, block], target)
    out.set(target[0]!, at)
  }
  return out.slice(RATE / 2, RATE * 1.9)
}
const strength = (s: Float32Array, hz: number): number => {
  let a = 0
  let b = 0
  s.forEach((v, i) => {
    a += v * Math.cos((2 * Math.PI * hz * i) / RATE)
    b += v * Math.sin((2 * Math.PI * hz * i) / RATE)
  })
  return (2 * Math.hypot(a, b)) / s.length
}

test.each([[-12, 440, 220], [-4, 300, 300 * 2 ** (-4 / 12)], [3, 440, 440 * 2 ** (3 / 12)], [7, 110, 110 * 2 ** (7 / 12)], [12, 440, 880]])('Tonhoehe %i Halbtoene: aus %i Hz wird der richtige Ton', (st, from, to) => {
  const out = shift(st, from)
  expect(out.every(Number.isFinite)).toBe(true)
  const power = Math.sqrt(out.reduce((x, y) => x + y * y, 0) / out.length)
  // Reiner Ton von 0,5 hat 0,354 Effektivwert: Lautstaerke bleibt, und fast alles liegt auf dem Zielton
  expect(power).toBeGreaterThan(0.32)
  expect(power).toBeLessThan(0.38)
  // In 100-ms-Fenstern, weil winzige Phasenspruenge ueber lange Zeit einen reinen Ton vortaeuschen oder verdecken
  for (let i = 0; i + 4800 <= out.length; i += 4800) {
    const part = out.subarray(i, i + 4800)
    expect(strength(part, to)).toBeGreaterThan(0.47)
    expect(strength(part, from)).toBeLessThan(0.06)
  }
  // Ueber die ganze Zeit hoechstens 3 Cent daneben
  const near = [-3, 0, 3].map((cent) => strength(out, to * 2 ** (cent / 1200)))
  expect(Math.max(...near)).toBeGreaterThan(Math.max(strength(out, to * 2 ** (-8 / 1200)), strength(out, to * 2 ** (8 / 1200))))
})

test('Kopplung wie bei Vinyl, in beide Richtungen und innerhalb der Grenzen', () => {
  const linked = withLink(withTempo(defaultSound, 1.25), true)
  expect(linked.pitch).toBeCloseTo(3.863, 2)
  expect(withPitch(linked, 12)).toMatchObject({ tempo: 2, pitch: 12 })
  expect(withTempo(linked, 0.1)).toMatchObject({ tempo: 0.5, pitch: -12 })
  expect(withTempo(defaultSound, 1.35)).toMatchObject({ tempo: 1.35, pitch: 0 })
  expect(withLink(linked, false)).toMatchObject({ tempo: 1.25, pitch: 0 })
})

test('Der Ton wird nur bearbeitet, wenn etwas eingestellt ist', () => {
  expect(shapes(defaultSound, 'youtube')).toBe(false)
  expect(shapes(withTempo(defaultSound, 1.35), 'youtube')).toBe(false)
  const vinyl = withLink(withTempo(defaultSound, 0.8), true)
  expect(shapes(vinyl, 'youtube')).toBe(true)
  // Eigene Dateien aendern die Tonhoehe schon im Player, sonst waere sie doppelt verschoben
  expect(shiftFor(vinyl, 'local')).toBe(0)
  expect(shapes({ ...defaultSound, eq: true }, 'youtube')).toBe(false)
  expect(shapes({ ...defaultSound, eq: true, gains: PRESETS.bass }, 'local')).toBe(true)
  expect(shapes({ ...defaultSound, reverb: true }, 'soundcloud')).toBe(true)
})

test('Equalizer-Kurve folgt den Reglern', () => {
  expect(response(PRESETS.flat, 1000)).toBe(0)
  expect(response(BANDS.map((f) => (f === 1000 ? 6 : 0)), 1000)).toBeCloseTo(6)
  expect(response(PRESETS.bass, 40)).toBeGreaterThan(6)
  expect(Math.abs(response(PRESETS.bass, 8000))).toBeLessThan(0.1)
})

test('Alte Bibliothek bekommt Klang-Vorgaben, kaputte Werte werden begrenzt', () => {
  expect(cleanLibrary({ settings: { volume: 0.4 } }).settings).toMatchObject({ volume: 0.4, sound: defaultSound, bar: true })
  const { sound } = cleanLibrary({ settings: { sound: { tempo: 99, pitch: 'x', room: -1, gains: [50, null, 3], eq: 'ja' } } }).settings
  expect(sound).toMatchObject({ tempo: 2, pitch: 0, room: 0, eq: false })
  expect(sound.gains).toEqual([12, 0, 3, 0, 0, 0, 0, 0, 0, 0])
  expect(cleanBar({ title: '' })).toBeNull()
  expect(cleanBar({ title: 'A', cover: 'javascript:1', progress: 7 })).toEqual({ title: 'A', artist: '', playing: false, liked: false, canSkip: false, progress: 1, language: 'de', reduce: false, time: 0, rate: 1 })
})
