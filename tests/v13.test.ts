import { Loudness, levelFor } from '@shared/loudness'
import { current, emptyQueue, next, setShuffle, start } from '@shared/queue'
import { addListening, recapDue, recapOf, recapYear } from '@shared/recap'
import { pack, unpack } from '@shared/session'
import type { Track, YearStats } from '@shared/types'
import { cleanBackup, cleanLibrary, cleanPresence, cleanSession } from '@shared/validate'
import { createServer, type Socket } from 'node:net'
import { expect, test } from 'vitest'
import { Discord } from '../src/main/discord'

const t = (n: string, artist = 'A'): Track => ({ id: `youtube:${n.padEnd(11, '_')}`, source: 'youtube', ref: n.padEnd(11, '_'), title: n, artists: [{ name: artist }], duration: 100 })

test('Sitzung: Mischen laesst sich auch nach dem Neustart zuruecknehmen', () => {
  const mixed = setShuffle(start(emptyQueue, ['a', 'b', 'c', 'd'].map((n) => t(n)), 2), true)
  const back = unpack(cleanSession(JSON.parse(JSON.stringify(pack(mixed, 42))))!)
  expect(current(back)?.track.title).toBe('c')
  expect(back.items.map((i) => i.track.title)).toEqual(mixed.items.map((i) => i.track.title))
  expect(setShuffle(back, false).items.map((i) => i.track.title).join('')).toBe('abcd')
  expect(new Set(back.items.map((i) => i.key)).has(back.nextKey)).toBe(false)
  expect(next(back, 'auto')).not.toBeNull()
  expect(cleanSession({ tracks: [{ kaputt: 1 }] })).toBeNull()
  expect(cleanSession({ tracks: [t('a')], index: 7 })?.index).toBe(0)
})

test('Rueckblick: 1. Dezember beginnt ein neues Jahr, Dezember und Januar zeigen das alte', () => {
  expect(recapYear(new Date(2027, 10, 30, 23, 59))).toBe(2027)
  expect(recapYear(new Date(2027, 11, 1))).toBe(2028)
  expect(recapDue(new Date(2027, 10, 30))).toBeNull()
  expect(recapDue(new Date(2027, 11, 1))).toBe(2027)
  expect(recapDue(new Date(2028, 0, 31))).toBe(2027)
  let stats: YearStats[] = []
  const may = new Date(2027, 4, 1)
  stats = addListening(stats, t('x', 'Eins'), 60, 1, may)
  stats = addListening(stats, t('y', 'Zwei'), 200, 1, may)
  stats = addListening(stats, t('x', 'Eins'), 60, 1, may)
  stats = addListening(stats, t('z', 'Zwei'), 5, 0, may)
  const r = recapOf(stats[0]!)!
  expect(r.songs.map((h) => h.track.title)).toEqual(['x', 'y'])
  expect(r.artists[0]!.name).toBe('Zwei')
  expect(r.minutes).toBe(5)
  stats = addListening(stats, t('x'), 1, 0, new Date(2027, 11, 1))
  expect(stats.map((s) => s.year)).toEqual([2027, 2028])
})

test('Lautheit: laute Titel werden leiser, Pausen zaehlen nicht, ein leises Intro reisst nichts hoch', () => {
  const power = (lufs: number) => 10 ** ((lufs + 0.691) / 10)
  const loud = new Loudness()
  for (let i = 0; i < 200; i++) loud.add(power(i % 4 ? -8 : -80))
  expect(loud.value()).toBeCloseTo(-8, 1)
  expect(levelFor(loud.value())).toBeCloseTo(0.501, 2)
  const intro = new Loudness()
  for (let i = 0; i < 5; i++) intro.add(power(-35))
  expect(levelFor(intro.estimate('youtube'))).toBeLessThan(1.6)
  expect(levelFor(-50)).toBeCloseTo(2, 1)
})

test('Alte Bibliotheken bekommen Startprofile, geloeschte kommen nicht wieder', () => {
  expect(cleanLibrary({}).profiles.map((p) => p.name)).toEqual(['Slowed + Hall', 'Nightcore'])
  expect(cleanLibrary({ profiles: [] }).profiles).toEqual([])
  expect(cleanLibrary({ settings: { discordId: '12; drop' } }).settings.discordId).toBe('')
  const p = { id: 'own:1', title: 'P', tracks: [], createdAt: 1 }
  expect(cleanLibrary({ playlists: [{ ...p, link: 'https://evil.example/x' }] }).playlists[0]!.link).toBeUndefined()
  expect(cleanLibrary({ playlists: [{ ...p, link: 'https://soundcloud.com/a/sets/b', known: ['q'] }] }).playlists[0]!.known).toEqual(['q'])
  expect(cleanBackup({ playlists: [] })).toBeNull()
  expect(cleanPresence({ title: 'x', cover: 'kulisse://media/cover/0123456789abcdef' })?.cover).toBeUndefined()
})

test('Discord: Anmeldung, Titel, falsche ID und kein Discord', async () => {
  const pipe = `\\\\?\\pipe\\tune-test-${process.pid}`
  const got: [number, any][] = []
  const frame = (op: number, data: unknown): Buffer => {
    const body = Buffer.from(JSON.stringify(data))
    const head = Buffer.alloc(8)
    head.writeInt32LE(op, 0)
    head.writeInt32LE(body.length, 4)
    return Buffer.concat([head, body])
  }
  const server = createServer((s: Socket) => s.on('data', (d: Buffer) => {
    for (let at = 0; at < d.length; at += 8 + d.readInt32LE(at + 4)) {
      const data = JSON.parse(d.subarray(at + 8, at + 8 + d.readInt32LE(at + 4)).toString())
      got.push([d.readInt32LE(at), data])
      if (data.client_id === '1'.repeat(18)) {
        const ready = frame(1, { cmd: 'DISPATCH', evt: 'READY' })
        // Nachrichten kommen nicht immer am Stueck an
        s.write(ready.subarray(0, 5))
        setTimeout(() => s.write(ready.subarray(5)), 20)
      } else if (data.client_id) s.end(frame(2, { code: 4000, message: 'Invalid Client ID' }))
    }
  }))
  await new Promise<void>((done) => server.listen(pipe, done))
  const discord = new Discord([`${pipe}-fehlt`, pipe])
  expect(await discord.show('1'.repeat(18), { title: 'S', artist: 'SZA', cover: 'https://x.y/z.jpg', start: 1000, end: 2000 })).toBe('connected')
  await new Promise((go) => setTimeout(go, 50))
  const { activity } = got.at(-1)![1].args
  expect(activity).toMatchObject({ type: 2, state: 'SZA', timestamps: { start: 1000, end: 2000 }, assets: { large_image: 'https://x.y/z.jpg' } })
  expect(activity.details.length).toBeGreaterThanOrEqual(2)
  expect(await discord.show('1'.repeat(18), null)).toBe('connected')
  await new Promise((go) => setTimeout(go, 50))
  expect(got.at(-1)![1].args.activity).toBeUndefined()
  expect(await discord.show('2'.repeat(18), null)).toBe('bad-id')
  expect(await discord.show('', null)).toBe('off')
  await new Promise((done) => server.close(done))
  expect(await new Discord([pipe]).show('1'.repeat(18), null)).toBe('not-running')
})
