import { crossDue, fadeFor, ramp, tailGain } from '@shared/blend'
import { cleanFade, cleanLibrary } from '@shared/validate'
import { expect, test } from 'vitest'

const cross = { mode: 'cross', seconds: 5 } as const

test('crossfade starts only shortly before the end', () => {
  expect(crossDue(cross, 190, 200, 200, 1)).toBe(false)
  expect(crossDue(cross, 194.5, 200, 200, 1)).toBe(true)
  // Double tempo: the rest is over twice as fast
  expect(crossDue(cross, 189, 200, 200, 2)).toBe(true)
  expect(crossDue({ mode: 'fade', seconds: 5 }, 194.5, 200, 200, 1)).toBe(false)
})

test('ads, previews and missing lengths do not trigger a crossfade', () => {
  expect(crossDue(cross, 12, 15, 200, 1)).toBe(false)
  expect(crossDue(cross, 0, 0, 200, 1)).toBe(false)
  expect(crossDue(cross, 194.5, 200, 0, 1)).toBe(true)
})

test('short pieces do not consist of nothing but fade', () => {
  expect(crossDue({ mode: 'cross', seconds: 12 }, 1, 9, 9, 1)).toBe(false)
  expect(tailGain(12, 4, 9)).toBe(1)
  expect(tailGain(12, 1.5, 9)).toBeCloseTo(Math.SQRT1_2)
})

test('every kind fades at the right time', () => {
  expect(fadeFor(cross, 'cross')).toEqual({ out: 0, in: 5, hold: true })
  expect(fadeFor({ mode: 'fade', seconds: 4 }, 'end')).toEqual({ out: 0, in: 4, hold: false })
  expect(fadeFor({ mode: 'in', seconds: 4 }, 'end').in).toBe(4)
  expect(fadeFor({ mode: 'in', seconds: 8 }, 'skip').out).toBeLessThan(2)
  for (const why of ['cross', 'end', 'skip'] as const) expect(fadeFor({ mode: 'off', seconds: 5 }, why)).toEqual({ out: 0, in: 0, hold: false })
})

test('the volume stays the same while crossfading', () => {
  for (const p of [0, 0.25, 0.5, 0.8, 1]) expect(ramp(0, 1, p) ** 2 + ramp(1, 0, p) ** 2).toBeCloseTo(1)
  expect(ramp(0.4, 0, 0)).toBeCloseTo(0.4)
  expect(tailGain(0, 1, 200)).toBe(1)
})

test('transitions from the saved file are checked', () => {
  expect(cleanLibrary({}).settings.blend).toEqual(cross)
  expect(cleanLibrary({ settings: { blend: { mode: 'off', seconds: 99 } } }).settings.blend).toEqual({ mode: 'off', seconds: 12 })
  expect(cleanLibrary({ settings: { blend: { mode: 'x', seconds: '3' } } }).settings.blend).toEqual(cross)
  expect(cleanFade({ out: -1, in: Number.NaN, hold: 1 })).toEqual({ out: 0, in: 0, hold: false })
})
