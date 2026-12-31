import { isMusicHost, parseLink } from '@shared/links'
import { bestMatch, similarity } from '@shared/match'
import type { Track } from '@shared/types'
import { expect, test } from 'vitest'

const sp = '37i9dQZF1DX5Ejj0EkURtP'
test.each([
  ['https://www.youtube.com/playlist?list=PLFgquLnL59alW3xmYiWRaoz0oM3H17Lth', { source: 'youtube', kind: 'playlist', id: 'PLFgquLnL59alW3xmYiWRaoz0oM3H17Lth' }],
  ['music.youtube.com/watch?v=ZqSlV5LmrTg&list=PLFgquLnL59alW3xm', { source: 'youtube', kind: 'playlist', id: 'PLFgquLnL59alW3xm' }],
  ['https://music.youtube.com/watch?v=ZqSlV5LmrTg&list=RDAMVMZqSlV5LmrTg', { source: 'youtube', kind: 'video', id: 'ZqSlV5LmrTg' }],
  ['https://youtu.be/ZqSlV5LmrTg?si=abc', { source: 'youtube', kind: 'video', id: 'ZqSlV5LmrTg' }],
  [`https://open.spotify.com/intl-de/playlist/${sp}?si=1`, { source: 'spotify', kind: 'playlist', id: sp }],
  [`spotify:album:${sp}`, { source: 'spotify', kind: 'album', id: sp }],
  ['  https://soundcloud.com/forss/sets/soulhack?utm=1 ', { source: 'soundcloud', url: 'https://soundcloud.com/forss/sets/soulhack' }],
  ['https://on.soundcloud.com/AbC12', { source: 'soundcloud', url: 'https://on.soundcloud.com/AbC12' }],
])('Link %s', (url, want) => expect(parseLink(url)).toEqual(want))

test.each(['', 'hallo welt', 'https://example.com/playlist?list=PLFgquLnL59al', 'https://youtube.com/', 'https://open.spotify.com/playlist/kurz', 'https://soundcloud.com/', 'https://evil.com/open.spotify.com/playlist/' + sp, 'javascript:alert(1)'])(
  'kein Musiklink: %s', (url) => expect(parseLink(url)).toBeNull())

const t = (title: string, artist: string, duration: number): Track => ({ id: title + duration, source: 'youtube', ref: 'x', title, artists: [{ name: artist }], duration })
const want = t('Snooze', 'SZA', 202)
test('Zuordnung meidet Remix, Live und falsche Laenge', () => {
  expect(bestMatch(want, [t('Snooze (Live)', 'SZA', 202), t('Snooze (Remix)', 'SZA', 200), t('Snooze', 'SZA', 201)])?.duration).toBe(201)
  expect(bestMatch(want, [t('Snooze', 'SZA', 3600), t('Snooze', 'SZA', 203)])?.duration).toBe(203)
  expect(bestMatch(want, [t('Snooze', 'Karaoke Stars', 202)])).toBeUndefined()
  expect(bestMatch(want, [])).toBeUndefined()
})
test('Zuordnung versteht feat., Akzente und gesuchte Remixe', () => {
  expect(similarity(t('Déjà Vu (feat. X)', 'Beyoncé', 240), t('Deja Vu', 'Beyonce', 241))).toBeGreaterThan(0.9)
  expect(bestMatch(t('Song - Remix', 'A', 100), [t('Song', 'A', 100), t('Song (Remix)', 'A', 101)])?.title).toBe('Song (Remix)')
  expect(bestMatch(t('アイドル', 'YOASOBI', 213), [t('アイドル', 'YOASOBI', 214)])).toBeDefined()
})

test('„with“ im Titel ist kein Gastkuenstler', () => {
  const song = (ref: string, title: string) => ({ id: `youtube:${ref}`, source: 'youtube' as const, ref, title, artists: [{ name: 'Sam Smith' }], duration: 172 })
  expect(bestMatch(song('w', 'Stay With Me'), [song('a', 'Stay'), song('b', 'Stay With Me')])?.ref).toBe('b')
  expect(bestMatch(song('w', 'Stay (with Justin Bieber)'), [song('a', 'Stay')])?.ref).toBe('a')
})

test('Kanal und Kuenstler gelten als bekannte Seite, fremde Seiten nicht', () => {
  expect(['https://open.spotify.com/artist/x', 'youtube.com/@band'].map(isMusicHost)).toEqual([true, true])
  expect(['https://example.com/?u=youtube.com/', 'https://notyoutube.com/x'].map(isMusicHost)).toEqual([false, false])
})
