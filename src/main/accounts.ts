import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { copyFile, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { type Account, accountProblem, cleanEmail, cleanName, PASSWORD } from '@shared/account'
import { AppError } from './errors'
import { patiently } from './store'

/** `folder`: subfolder with the library. Empty for the first account, so everything from before accounts existed stays. */
interface Entry extends Account { salt: string; hash: string; folder: string }

const hashOf = (password: string, salt: string): Promise<Buffer> => new Promise((done, fail) =>
  scrypt(password.normalize('NFKC'), Buffer.from(salt, 'hex'), 64, { N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 26 }, (error, key) => (error ? fail(error) : done(key))))

const isEntry = (v: Partial<Entry> | null): v is Entry =>
  !!v && !!cleanEmail(v.email) && !!cleanName(v.name) && /^[a-f0-9]{32}$/.test(v.salt ?? '') && /^[a-f0-9]{128}$/.test(v.hash ?? '') && /^(konten\/[a-f0-9]{16})?$/.test(v.folder ?? '-')

/** Accounts on this PC only. They keep libraries apart but do not encrypt them. */
export class Accounts {
  private entries: Entry[] = []
  private active: Entry | undefined
  private last: Entry | undefined
  private readonly file: string

  constructor(dir: string) {
    this.file = join(dir, 'accounts.json')
  }

  get user(): Account | null {
    return this.active ? { name: this.active.name, email: this.active.email } : null
  }
  get known(): boolean {
    return this.entries.length > 0
  }
  get folder(): string {
    return (this.active ?? this.last)?.folder ?? ''
  }

  async load(): Promise<void> {
    const text = await patiently(() => readFile(this.file, 'utf8').catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return ''
      throw error
    }))
    if (!text) return
    try {
      const saved = JSON.parse(text) as { accounts?: Entry[]; active?: string; last?: string }
      this.entries = (Array.isArray(saved.accounts) ? saved.accounts : []).filter(isEntry)
      this.active = this.entries.find((e) => e.email === saved.active)
      this.last = this.entries.find((e) => e.email === saved.last)
    } catch {
      await copyFile(this.file, `${this.file}.defekt-${Date.now()}`).catch(() => {})
    }
  }

  async register(email: unknown, password: unknown, name: unknown): Promise<void> {
    const problem = accountProblem(email, password, name)
    if (problem) throw new AppError(problem)
    const salt = randomBytes(16).toString('hex')
    const hash = (await hashOf(password as string, salt)).toString('hex')
    const mail = cleanEmail(email)!
    if (this.entries.some((e) => e.email === mail)) throw new AppError('email-taken')
    const folder = this.entries.some((e) => e.folder === '') ? `konten/${randomBytes(8).toString('hex')}` : ''
    const entry = { email: mail, name: cleanName(name)!, salt, hash, folder }
    await this.save([...this.entries, entry], entry)
  }

  async login(email: unknown, password: unknown): Promise<void> {
    if (typeof password !== 'string' || password.length > PASSWORD.max) throw new AppError('wrong-login')
    const mail = cleanEmail(email)
    const entry = this.entries.find((e) => e.email === mail)
    // Do the math even without a match, otherwise the timing tells which addresses exist
    const hash = await hashOf(password, entry?.salt ?? '00'.repeat(16))
    if (!entry || !timingSafeEqual(hash, Buffer.from(entry.hash, 'hex'))) throw new AppError('wrong-login')
    await this.save(this.entries, entry)
  }

  async changePassword(old: unknown, next: unknown): Promise<void> {
    const me = this.active
    if (!me) throw new AppError('unknown')
    const known = await hashOf(typeof old === 'string' ? old.slice(0, PASSWORD.max) : '', me.salt)
    if (!timingSafeEqual(known, Buffer.from(me.hash, 'hex'))) throw new AppError('wrong-password')
    if (accountProblem(me.email, next, me.name)) throw new AppError('bad-password')
    const salt = randomBytes(16).toString('hex')
    const entry = { ...me, salt, hash: (await hashOf(next as string, salt)).toString('hex') }
    await this.save(this.entries.map((e) => (e.email === me.email ? entry : e)), entry)
  }

  logout(): Promise<void> {
    return this.save(this.entries, undefined)
  }

  private async save(entries: Entry[], active: Entry | undefined): Promise<void> {
    const last = active ?? this.active ?? this.last
    await writeFile(`${this.file}.tmp`, JSON.stringify({ accounts: entries, active: active?.email, last: last?.email }), 'utf8')
    await patiently(() => rename(`${this.file}.tmp`, this.file))
    this.entries = entries
    this.active = active
    this.last = last
  }
}
