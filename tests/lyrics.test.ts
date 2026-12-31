import { activeIndex, parseLrc, parseLyricsfile } from '@shared/lyrics'
import { expect, test } from 'vitest'

test('LRC mit verschiedenen Zeitformaten und Kopfzeilen', () => {
  expect(parseLrc('[ar:SZA]\n[00:13.32] Zeile eins\n[01:02.5]zwei\n[00:01]null\nohne Zeit')).toEqual([
    { text: 'null', start: 1 }, { text: 'Zeile eins', start: 13.32 }, { text: 'zwei', start: 62.5 },
  ])
})
test('mehrere Zeitmarken je Zeile, Versatz, leere Zeile als Pause', () => {
  expect(parseLrc('[00:10.00][00:20.00] Refrain\n[00:15.00]').map((l) => [l.start, l.text])).toEqual([[10, 'Refrain'], [15, ''], [20, 'Refrain']])
  expect(parseLrc('[offset:+500]\n[00:10.00]a')[0]!.start).toBe(9.5)
  expect(parseLrc('')).toEqual([])
})
test('aktive Zeile an den Grenzen', () => {
  const lines = parseLrc('[00:10.00]a\n[00:20.00]b')
  expect(activeIndex(lines, 9.99)).toBe(-1)
  expect(activeIndex(lines, 10)).toBe(0)
  expect(activeIndex(lines, 19.99)).toBe(0)
  expect(activeIndex(lines, 999)).toBe(1)
  expect(activeIndex([], 5)).toBe(-1)
})
test('Wortzeiten nur, wenn sie vollstaendig sind', () => {
  const lines = parseLyricsfile({ lines: [
    { text: 'I think', start_ms: 6380, end_ms: 7000, words: [{ text: 'I ', start_ms: 6380 }, { text: 'think', start_ms: 6680 }] },
    { text: 'kaputt', start_ms: 8000, words: [{ text: 'kaputt' }] },
    { text: 'ohne Zeit' }, null,
  ] })
  expect(lines).toHaveLength(2)
  expect(lines[0]!.words![1]).toEqual({ text: 'think', start: 6.68 })
  expect(lines[1]!.words).toBeUndefined()
  expect(parseLyricsfile(null)).toEqual([])
  expect(parseLyricsfile('Unsinn')).toEqual([])
})
