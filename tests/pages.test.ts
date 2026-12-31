import { allTracks } from '../src/main/music/pages'
import type { Track } from '@shared/types'
import { expect, test } from 'vitest'

const song = (ref: string): Track => ({ id: `youtube:${ref}`, source: 'youtube', ref, title: ref, artists: [], duration: 0 })
const refs = (list: Track[]): string => list.map((t) => t.ref).join('')
type Page = Parameters<typeof allTracks>[0]
const chain = (...pages: string[]): Page => {
  const [now = '', ...rest] = pages
  return { tracks: [...now].map(song), ...(rest.length ? { next: async () => chain(...rest) } : {}) }
}

test('Seiten: alles in Reihenfolge, doppelte Songs bleiben, wiederholte Seiten nicht', async () => {
  expect(refs(await allTracks(chain('abc', 'dea', 'f'), 100))).toBe('abcdeaf')
  expect(refs(await allTracks(chain('abc', 'abc', 'de'), 100))).toBe('abcde')
  expect(refs(await allTracks(chain('abc', '', 'de'), 100))).toBe('abc')
  expect(refs(await allTracks(chain('abc', 'def', 'ghi'), 4))).toBe('abcdef')
})

test('Seiten: endlos dieselbe Seite haengt nicht', async () => {
  let calls = 0
  const loop = (): Page => ({ tracks: [song('a'), song('b')], next: async () => (calls++, loop()) })
  expect(refs(await allTracks(loop(), 5000))).toBe('ab')
  expect(calls).toBe(3)
})
