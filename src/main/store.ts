import { existsSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Library, Session } from '@shared/types'
import { cleanLibrary, cleanSession } from '@shared/validate'

/** Virus scanners like to lock files for a moment */
export async function patiently<T>(run: () => Promise<T>): Promise<T> {
  for (let left = 4; ; left--) {
    try {
      return await run()
    } catch (error) {
      if (left === 0) throw error
      await wait(150)
    }
  }
}

export class Store {
  private dir = ''
  private queue: Promise<unknown> = Promise.resolve()
  library: Library = cleanLibrary(null)
  session: Session | null = null

  constructor(private readonly root: string, language: 'de' | 'en') {
    this.library.settings.language = language
  }

  private get file(): string {
    return join(this.dir, 'library.json')
  }

  /** Every account has its own folder. A new one only takes over the language. */
  async open(folder: string): Promise<void> {
    const { language } = this.library.settings
    await this.queue
    this.dir = join(this.root, folder)
    await mkdir(this.dir, { recursive: true })
    this.library = cleanLibrary(null)
    this.library.settings.language = language
    await Promise.all([this.load(), this.loadSession()])
  }

  private async load(): Promise<void> {
    for (const path of [this.file, `${this.file}.bak`]) {
      if (!existsSync(path)) continue
      // Read errors abort: carrying on with an empty library would overwrite the good file
      const text = await patiently(() => readFile(path, 'utf8'))
      try {
        this.library = cleanLibrary(JSON.parse(text))
        return
      } catch {
        // Keep the damaged file instead of overwriting it, then try the backup
        await copyFile(path, join(this.dir, `library.defekt-${Date.now()}.json`)).catch(() => {})
      }
    }
  }

  /** A broken session only costs the queue, so Tune simply starts empty */
  private async loadSession(): Promise<void> {
    this.session = await readFile(join(this.dir, 'session.json'), 'utf8').then((text) => cleanSession(JSON.parse(text)), () => null).catch(() => null)
  }
  saveSession(session: Session | null): Promise<void> {
    this.session = session
    const file = join(this.dir, 'session.json')
    const run = this.queue.then(async () => {
      await writeFile(`${file}.tmp`, JSON.stringify(session), 'utf8')
      await patiently(() => rename(`${file}.tmp`, file))
    })
    this.queue = run.catch(() => {})
    return run
  }

  /** Side file first, then rename: a crash always leaves a whole file behind. */
  save(library: Library): Promise<void> {
    this.library = library
    const { file } = this
    const run = this.queue.then(async () => {
      const tmp = `${file}.tmp`
      await writeFile(tmp, JSON.stringify(library), 'utf8')
      if (existsSync(file)) await copyFile(file, `${file}.bak`)
      await patiently(() => rename(tmp, file))
    })
    this.queue = run.catch(() => {})
    return run
  }
}
