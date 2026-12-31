import { add, current, emptyQueue, next, previous, remove, setShuffle, start } from '@shared/queue'
import type { Track } from '@shared/types'
import { expect, test } from 'vitest'

const t = (n: string): Track => ({ id: `youtube:${n}`, source: 'youtube', ref: n, title: n, artists: [], duration: 1 })
const abc = start(emptyQueue, [t('a'), t('b'), t('c')], 0)
const names = (q: typeof abc) => q.items.map((i) => i.track.ref).join('')
const now = (q: typeof abc | null) => q && current(q)?.track.ref
let seed = 1
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647

test('weiter und Ende der Schlange', () => {
  expect(now(next(abc, 'auto'))).toBe('b')
  const end = { ...abc, index: 2 }
  expect(next(end, 'auto')).toBeNull()
  expect(now(next({ ...end, repeat: 'all' }, 'auto'))).toBe('a')
})
test('Einen wiederholen gilt nur, wenn der Titel zu Ende laeuft', () => {
  const one = { ...abc, repeat: 'one' as const }
  expect(now(next(one, 'auto'))).toBe('a')
  expect(now(next(one, 'skip'))).toBe('b')
})
test('zurueck', () => {
  expect(now(previous({ ...abc, index: 2 }))).toBe('b')
  expect(now(previous(abc))).toBe('a')
  expect(now(previous({ ...abc, repeat: 'all' }))).toBe('c')
})
test('Mischen behaelt den laufenden Titel und laesst sich zuruecknehmen', () => {
  const playing = { ...abc, index: 1 }
  const mixed = setShuffle(playing, true, random)
  expect(now(mixed)).toBe('b')
  expect([...names(mixed)].sort().join('')).toBe('abc')
  const back = setShuffle(next(mixed, 'skip')!, false)
  expect(names(back)).toBe('abc')
  expect(now(back)).toBe(now(next(mixed, 'skip')))
})
test('im Mischmodus startet der angeklickte Titel', () => {
  const q = start({ ...emptyQueue, shuffle: true }, [t('a'), t('b'), t('c'), t('d')], 2, random)
  expect(now(q)).toBe('c')
  expect(names(setShuffle(q, false))).toBe('abcd')
})
test('entfernen vor, auf und nach dem laufenden Titel', () => {
  const q = { ...abc, index: 1 }
  expect(now(remove(q, q.items[0]!.key))).toBe('b')
  expect(now(remove(q, q.items[1]!.key))).toBe('c')
  expect(now(remove(q, q.items[2]!.key))).toBe('b')
  const last = { ...abc, index: 2 }
  expect(now(remove(last, last.items[2]!.key))).toBe('b')
})
test('hinzufuegen, auch doppelt und in eine leere Schlange', () => {
  expect(names(add(abc, [t('x')], 'next'))).toBe('axbc')
  const twice = add(abc, [t('a')], 'end')
  expect(new Set(twice.items.map((i) => i.key)).size).toBe(4)
  expect(now(add(emptyQueue, [t('x')], 'end'))).toBe('x')
  expect(names(setShuffle(add(setShuffle(abc, true, random), [t('x')], 'next'), false))).toBe('axbc')
})
test('leere Schlange', () => {
  expect(next(emptyQueue, 'skip')).toBeNull()
  expect(previous(emptyQueue)).toBeNull()
  expect(current(start(emptyQueue, [], 0))).toBeUndefined()
  expect(current(remove(start(emptyQueue, [t('a')], 0), 1))).toBeUndefined()
})
