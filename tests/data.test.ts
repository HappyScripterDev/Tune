import { extractPalette, luminance, MAX_LUMINANCE } from '@shared/palette'
import { cleanLibrary, cleanPlayerEvent, cleanTrack } from '@shared/validate'
import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'
import { LocalFiles } from '../src/main/local'
import { Store } from '../src/main/store'

vi.mock('electron', () => ({ net: {} }))

const track = { source: 'youtube', ref: 'ZqSlV5LmrTg', title: 'Snooze', artists: [{ name: 'SZA' }], duration: 202 }

const opened = async (dir: string) => {
  const store = new Store(dir, 'de')
  await store.open('')
  return store.library
}

test('Titel werden geprueft und gefaehrliche Werte verworfen', () => {
  expect(cleanTrack(track)?.id).toBe('youtube:ZqSlV5LmrTg')
  expect(cleanTrack({ ...track, ref: '../../etc' })).toBeNull()
  expect(cleanTrack({ ...track, source: 'constructor' })).toBeNull()
  expect(cleanTrack({ ...track, source: 'local', ref: 'C:\\Windows' })).toBeNull()
  expect(cleanTrack({ ...track, cover: 'file:///c:/x.png' })?.cover).toBeUndefined()
  expect(cleanTrack({ ...track, source: 'soundcloud', ref: 'https://evil.com/x' })).toBeNull()
  expect(cleanLibrary('kaputt').playlists).toEqual([])
})

test('Bibliothek uebersteht Neustart und beschaedigte Datei', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kulisse-'))
  const store = new Store(dir, 'en')
  await store.open('')
  expect(store.library.settings.language).toBe('en')
  const liked = cleanLibrary({ likes: [track] })
  await Promise.all([store.save(cleanLibrary({})), store.save(liked)])
  await store.save(liked)
  expect((await opened(dir)).likes).toHaveLength(1)
  await writeFile(join(dir, 'library.json'), '{"likes":[{')
  expect((await opened(dir)).likes).toHaveLength(1)
  const kept = (await readdir(dir)).find((f) => f.startsWith('library.defekt'))
  expect(await readFile(join(dir, kept!), 'utf8')).toBe('{"likes":[{')
})

test('Farben bleiben dunkel und sind immer vier', () => {
  const white = new Uint8Array(400).fill(255)
  const red = Uint8Array.from({ length: 400 }, (_, i) => [0, 0, 255, 255][i % 4]!)
  const green = Uint8Array.from({ length: 400 }, (_, i) => [0, 255, 0, 255][i % 4]!)
  for (const image of [white, red, green]) {
    const colors = extractPalette(image)
    expect(colors).toHaveLength(4)
    for (const c of colors) {
      const [h, s, l] = c.match(/\d+/g)!.map(Number) as [number, number, number]
      expect(luminance({ h, s: s / 100, l: l / 100 })).toBeLessThanOrEqual(MAX_LUMINANCE + 0.002)
    }
  }
  expect(extractPalette(red)[0]).toMatch(/^hsl\(0 70%/)
  expect(extractPalette(new Uint8Array())).toEqual([])
})

test('Meldungen aus dem Player-Fenster werden geprueft', () => {
  expect(cleanPlayerEvent({ type: 'time', key: 1, time: 3, duration: 9, extra: 'x' })).toEqual({ type: 'time', key: 1, time: 3, duration: 9 })
  for (const bad of [null, { type: 'time', key: 1, time: Number.NaN, duration: 9 }, { type: 'state', key: 1, state: 'boese' }, { type: 'ended', key: 'x' }, { type: 'media', action: 'quit' }, { type: 'fremd', key: 1 }])
    expect(cleanPlayerEvent(bad)).toBeNull()
})

test('Musikordner: Unterordner, fremde Dateien, fehlender Ordner', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kulisse-'))
  await mkdir(join(dir, 'a', 'b'), { recursive: true })
  await Promise.all([writeFile(join(dir, 'a', 'b', 'x.mp3'), 'kaputt'), writeFile(join(dir, 'text.txt'), '')])
  const found = await new LocalFiles(dir).scan([dir, join(dir, 'gibt-es-nicht')])
  expect(found.map((t) => t.title)).toEqual(['x'])
})
