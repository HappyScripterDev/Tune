import { accountProblem } from '@shared/account'
import { assemble, plan, taste, today, topGenres } from '@shared/mix'
import type { Track } from '@shared/types'
import { cleanLibrary } from '@shared/validate'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'
import { Accounts } from '../src/main/accounts'
import { Store } from '../src/main/store'
// @ts-expect-error reines Skript ohne Typen
import { nextVersion } from '../scripts/version.mjs'

vi.mock('electron', () => ({ net: {} }))
const { pickGenre } = await import('../src/main/genre')

const ref = (n: string): string => n.replace(/\W/g, '').padEnd(11, '_').slice(0, 11)
const t = (n: string, artist = 'A'): Track => ({ id: `youtube:${ref(n)}`, source: 'youtube', ref: ref(n), title: n, artists: [{ name: artist }], duration: 100 })
const place = (): Promise<string> => mkdtemp(join(tmpdir(), 'tune-'))

test('Konto: anlegen, abmelden, anmelden, falsches Passwort', async () => {
  const dir = await place()
  const a = new Accounts(dir)
  await a.load()
  expect([a.user, a.known, a.folder]).toEqual([null, false, ''])
  await a.register(' Test@Example.org ', 'geheim-123', '  Mia   M ')
  expect(a.user).toEqual({ name: 'Mia M', email: 'test@example.org' })
  const file = await readFile(join(dir, 'accounts.json'), 'utf8')
  expect(file).not.toContain('geheim-123')

  const again = new Accounts(dir)
  await again.load()
  expect(again.user?.name).toBe('Mia M')
  await again.logout()
  expect(again.user).toBeNull()
  await expect(again.login('test@example.org', 'geheim-124')).rejects.toMatchObject({ code: 'wrong-login' })
  await expect(again.login('niemand@example.org', 'geheim-123')).rejects.toMatchObject({ code: 'wrong-login' })
  await expect(again.login(['x'], { length: 9 })).rejects.toMatchObject({ code: 'wrong-login' })
  expect(again.user).toBeNull()
  await again.login('TEST@example.org', 'geheim-123')
  expect(again.user?.email).toBe('test@example.org')
  await expect(again.register('test@example.org', 'anderes-pw', 'Neu')).rejects.toMatchObject({ code: 'email-taken' })
})

test('Konto: Eingaben', () => {
  expect(accountProblem('a@b.de', '12345678', 'Mia')).toBeNull()
  expect(accountProblem('a@b.de', '1234567', 'Mia')).toBe('bad-password')
  for (const mail of ['', 'ab.de', 'a@b', 'a b@c.de', 'a@b.', 5]) expect(accountProblem(mail, '12345678', 'Mia')).toBe('bad-email')
  expect(accountProblem('a@b.de', '12345678', ' ')).toBe('bad-name')
})

test('Konto: das erste behaelt vorhandene Songs, das zweite faengt leer an', async () => {
  const dir = await place()
  await writeFile(join(dir, 'library.json'), JSON.stringify({ likes: [t('alt')], settings: { language: 'en' } }))
  const a = new Accounts(dir)
  const store = new Store(dir, 'de')
  await a.register('eins@example.org', 'passwort1', 'Eins')
  await store.open(a.folder)
  expect(store.library.likes).toHaveLength(1)
  await a.logout()
  await a.register('zwei@example.org', 'passwort2', 'Zwei')
  await store.open(a.folder)
  expect([store.library.likes.length, store.library.settings.language]).toEqual([0, 'en'])
  await store.save({ ...store.library, likes: [t('x'), t('y')] })
  await a.login('eins@example.org', 'passwort1')
  await store.open(a.folder)
  expect(store.library.likes.map((x) => x.title)).toEqual(['alt'])
})

test('Konto: kaputte oder fremde Eintraege oeffnen keinen anderen Ordner', async () => {
  const dir = await place()
  await writeFile(join(dir, 'accounts.json'), JSON.stringify({ accounts: [{ email: 'a@b.de', name: 'Mia', salt: 'a'.repeat(32), hash: 'b'.repeat(128), folder: '../../weg' }], active: 'a@b.de' }))
  const a = new Accounts(dir)
  await a.load()
  expect([a.user, a.folder]).toEqual([null, ''])
  await writeFile(join(dir, 'accounts.json'), '{kaputt')
  await a.load()
  expect(a.user).toBeNull()
})

const heard = { likes: [t('Eins', 'Rap A'), t('Zwei', 'Rap A'), t('Drei', 'Rock B')], history: [t('Vier', 'Rap C'), t('Eins', 'Rap A')], stats: [{ year: 2027, tracks: [{ track: t('Fuenf', 'Rap C'), plays: 4, seconds: 500 }] }], playlists: [] }
const genres = { 'Rap A': 'Hip-Hop/Rap', 'Rap C': 'Hip-Hop/Rap', 'Rock B': 'Rock' }

test('Mixtapes: Geschmack und Musikrichtung', () => {
  const all = taste(heard)
  expect(all.map((a) => a.artist)).toEqual(['Rap A', 'Rap C', 'Rock B'])
  expect(all[0]!.tracks[0]!.title).toBe('Eins')
  expect(topGenres(all, genres).map((g) => g.genre)).toEqual(['Hip-Hop/Rap', 'Rock'])
  expect(topGenres(all, { 'Rap A': '' })).toEqual([])
  expect(plan([], {}, 'x')).toEqual([])
  expect(plan(all, genres, 'x').map((p) => p.kind)).toEqual(['genre', 'genre', 'discover', 'artist', 'artist'])
  expect(plan(all, {}, 'x').map((p) => p.kind)).toEqual(['discover', 'artist', 'artist'])
})

test('Mixtapes: nichts doppelt, Entdeckungen sind neu, am selben Tag gleich', () => {
  const all = taste(heard)
  const plans = plan(all, genres, '2027-01-01')
  const related = [[t('Eins (feat. X)', 'Rap A'), t('Zwei - Slowed', 'Rap A'), t('Drei (ultra slowed)', 'Rock B'), ...Array.from({ length: 20 }, (_, i) => t(`Neu ${i}`, `K${i % 9}`))], Array.from({ length: 20 }, (_, i) => t(`Neu ${i}`, `K${i % 9}`))]
  const discover = assemble(plans.find((p) => p.kind === 'discover')!, related, all, '2027-01-01')!
  expect(discover.tracks.map((x) => x.title)).not.toContain('Eins (feat. X)')
  expect(discover.tracks.every((x) => x.title.startsWith('Neu'))).toBe(true)
  expect(new Set(discover.tracks.map((x) => x.id)).size).toBe(discover.tracks.length)
  expect(discover.tracks).toHaveLength(20)
  const rap = assemble(plans[0]!, related, all, '2027-01-01')!
  expect(rap.tracks.some((x) => x.title.startsWith('Eins'))).toBe(true)
  expect(rap.tracks.some((x) => x.title.startsWith('Neu'))).toBe(true)
  expect(assemble(plans[0]!, related, all, '2027-01-01')).toEqual(rap)
  expect(assemble(plans[0]!, [], all, 'x')).toBeNull()
  const saved = cleanLibrary(JSON.parse(JSON.stringify({ genres, mixes: { day: '2027-01-01', items: [rap] } })))
  expect(saved.mixes.items[0]).toEqual(rap)
  expect(cleanLibrary({ mixes: { items: [{ id: 'own:1', kind: 'genre' }, 7] } }).mixes).toEqual({ day: '', items: [] })
  expect(today(new Date(2027, 0, 5))).toBe('2027-01-05')
})

test('Musikrichtung nur bei genau diesem Kuenstler', () => {
  const found = { results: [{ artistName: 'Savage Boy Avicii', primaryGenreName: 'Hip-Hop/Rap' }, { artistName: 'AVICII', primaryGenreName: 'Dance' }] }
  expect(pickGenre('Avicii', found)).toBe('Dance')
  expect(pickGenre('Avicii 2', found)).toBe('')
  expect(pickGenre('x', {})).toBe('')
})

test('Jeder Upload ergibt eine neuere Version', () => {
  expect(nextVersion('1.4.0', 'v0.0.0')).toBe('1.4.0')
  expect(nextVersion('1.4.0', 'v1.4.0')).toBe('1.4.1')
  expect(nextVersion('1.4.0', 'v1.4.9')).toBe('1.4.10')
  expect(nextVersion('2.0.0', 'v1.9.9')).toBe('2.0.0')
  expect(nextVersion('1.10.0', 'v1.9.9')).toBe('1.10.0')
})
