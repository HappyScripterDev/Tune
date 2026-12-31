import { cleanLibrary } from '@shared/validate'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'
import { Accounts } from '../src/main/accounts'

vi.mock('electron', () => ({ net: {} }))

test('password change needs the old one and replaces it', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'tune-'))
  const a = new Accounts(dir)
  await a.load()
  await expect(a.changePassword('x', 'something-new')).rejects.toMatchObject({ code: 'unknown' })
  await a.register('mia@example.org', 'first-password', 'Mia')
  await a.register('ben@example.org', 'bens-password', 'Ben')
  await a.login('mia@example.org', 'first-password')
  await expect(a.changePassword('wrong-password', 'second-password')).rejects.toMatchObject({ code: 'wrong-password' })
  await expect(a.changePassword({}, 'second-password')).rejects.toMatchObject({ code: 'wrong-password' })
  await expect(a.changePassword('first-password', 'short')).rejects.toMatchObject({ code: 'bad-password' })
  await a.changePassword('first-password', 'second-password')

  const again = new Accounts(dir)
  await again.load()
  expect(again.user?.name).toBe('Mia')
  await expect(again.login('mia@example.org', 'first-password')).rejects.toMatchObject({ code: 'wrong-login' })
  await again.login('mia@example.org', 'second-password')
  await again.login('ben@example.org', 'bens-password')
  expect(await readFile(join(dir, 'accounts.json'), 'utf8')).not.toMatch(/second-password/)
})

test('new settings: sensible defaults for old libraries, nonsense falls back', () => {
  expect(cleanLibrary({ settings: { language: 'en' } }).settings).toMatchObject({ resume: true, tray: false, size: 'normal', beams: true, glow: 'normal', lyricsSize: 'normal', lyricsShift: 0, mixes: true })
  expect(cleanLibrary({ settings: { size: 'huge', glow: 3, lyricsShift: 99, tray: 'yes', mixes: false } }).settings).toMatchObject({ size: 'normal', glow: 'normal', lyricsShift: 5, tray: false, mixes: false })
})
