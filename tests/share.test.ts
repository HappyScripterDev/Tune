import { deflateRawSync } from 'node:zlib'
import { SHARE_PAGE, sharePart } from '@shared/links'
import type { Source, Track } from '@shared/types'
import { cleanLibrary } from '@shared/validate'
import { expect, test } from 'vitest'
import { parseQueue } from '../src/main/music/queue'
import { packShare, readShare } from '../src/main/share'

const make = (source: Source, ref: string, extra: Partial<Track> = {}): Track => ({ id: `${source}:${ref}`, source, ref, title: 'Slow Orbit', artists: [{ name: 'Nadir Club' }, { name: 'Fernway' }], duration: 170, ...extra })
const tube = make('youtube', 'dQw4w9WgXcQ')
const cloud = make('soundcloud', 'https://api.soundcloud.com/tracks/123456', { cover: 'https://i1.sndcdn.com/artworks-abc-t500x500.jpg' })
const spotify = make('spotify', '37i9dQZF1DX5Ejj0EkURtP')
const file = make('local', '0123456789abcdef')
const pack = (value: unknown): string => deflateRawSync(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url')
const open = (link: string) => readShare(sharePart(link)!)

test('a shared playlist arrives in the same order, without own files', () => {
  const r = packShare('Nachtfahrt für zwei 🌙', [cloud, tube, file, spotify, { ...spotify, match: 'kJQP7kiw5Fk' }])!
  expect(r.missing).toBe(1)
  expect(r.link.startsWith(`${SHARE_PAGE}#`)).toBe(true)
  expect(open(r.link)).toEqual({ title: 'Nachtfahrt für zwei 🌙', items: [cloud, 'dQw4w9WgXcQ', spotify, 'kJQP7kiw5Fk'] })
  expect(open(`tune://open/${sharePart(r.link)}/`)).toEqual(open(r.link))
})
test('albums travel as their ID', () => expect(open(packShare('Low Tide', [], 'yt:MPREb_1234567890')!.link)).toEqual({ title: 'Low Tide', collection: 'yt:MPREb_1234567890', items: [] }))

test('a link holds more than a hundred songs and says when it gets too long', () => {
  const random = (n: number): Track[] => Array.from({ length: n }, () => make('youtube', Array.from({ length: 11 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[Math.floor(Math.random() * 64)]).join('')))
  expect(packShare('Viel', random(130))!.link.length).toBeLessThanOrEqual(1900)
  expect(packShare('Zu viel', random(400))).toBeNull()
})
test.each([
  ['nonsense', 'abcdefghij'], ['no JSON', pack('hallo')], ['null', pack('null')], ['other version', pack({ v: 2, n: 'x', t: ['dQw4w9WgXcQ'] })], ['no title', pack({ v: 1, t: ['dQw4w9WgXcQ'] })],
  ['only bad entries', pack({ v: 1, n: 'x', t: ['../../etc', 5, null, ['l', '0123456789abcdef', 'x', [], 1], ['s', 'https://evil.com/a', 'x', [], 1]] })], ['bad album', pack({ v: 1, n: 'x', c: 'own:1' })],
  ['a bomb', pack(JSON.stringify({ v: 1, n: 'x', t: ['dQw4w9WgXcQ'], x: 'a'.repeat(5e6) }))],
])('refuses %s', (_name, data) => expect(readShare(data)).toBeNull())
test('pictures only come from SoundCloud', () => expect(readShare(pack({ v: 1, n: 'x', t: [['s', '1', 'x', [], 1, 'https://evil.com/pixel.png']] }))?.items[0]).not.toHaveProperty('cover'))
test.each(['tune://open/', 'tune://other/abcdefghij', 'https://evil.com/Tune/open/#abcdefghij', 'https://happyscripterdev.github.io/Tune/', 'tune://open/abc"def ghi'])('not a shared link: %s', (url) => expect(sharePart(url)).toBeNull())

test('reads songs from the queue', () => {
  const song = { videoId: 'dQw4w9WgXcQ', title: { runs: [{ text: 'Slow ' }, { text: 'Orbit' }] }, lengthText: { runs: [{ text: '1:02:50' }] }, thumbnail: { thumbnails: [{ url: 'https://a/x=w60-h60-l90', width: 60 }, { url: 'https://a/x=w544-h544-l90', width: 544 }] },
    longBylineText: { runs: [{ text: 'Nadir Club', navigationEndpoint: { browseEndpoint: { browseId: 'UC123' } } }, { text: ' • ' }, { text: 'Low Tide', navigationEndpoint: { browseEndpoint: { browseId: 'MPREb_1' } } }] } }
  const want = { id: 'youtube:dQw4w9WgXcQ', source: 'youtube', ref: 'dQw4w9WgXcQ', title: 'Slow Orbit', artists: [{ name: 'Nadir Club', id: 'UC123' }], album: { name: 'Low Tide', id: 'MPREb_1' }, duration: 3770, cover: 'https://a/x=w720-h720-l90-rj' }
  expect(parseQueue({ queueDatas: [{ content: { playlistPanelVideoRenderer: song } }, { content: { playlistPanelVideoWrapperRenderer: { primaryRenderer: { playlistPanelVideoRenderer: song } } } }, { content: {} }, {}] })).toEqual([want, want])
  expect(parseQueue(undefined)).toEqual([])
})
test('output device', () => {
  const output = { id: 'ecc6e596933f', label: 'Kopfhörer' }
  expect(cleanLibrary({ settings: { output } }).settings.output).toEqual(output)
  for (const bad of [undefined, null, 'x', { id: 'x' }, { id: 1, label: 'x' }, { id: 'x'.repeat(300), label: 'x' }]) expect(cleanLibrary({ settings: { output: bad } }).settings.output).toBeNull()
})
