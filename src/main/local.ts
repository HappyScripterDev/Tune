import { createHash } from 'node:crypto'
import { readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import type { Track } from '@shared/types'
import { cleanTrack } from '@shared/validate'
import { parseFile, selectCover } from 'music-metadata'

const TYPES: Record<string, string> = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav' }

interface Entry { path: string; mtime: number; track: Track }

/** Ein gesperrter Unterordner darf nicht den ganzen Musikordner leeren. */
async function walk(folder: string, paths: Set<string>): Promise<void> {
  const found = await readdir(folder, { withFileTypes: true }).catch(() => [])
  for (const f of found) {
    const path = join(folder, f.name)
    if (f.isDirectory()) await walk(path, paths)
    else if (f.isFile() && extname(f.name).toLowerCase() in TYPES) paths.add(path)
  }
}

export class LocalFiles {
  private readonly entries = new Map<string, Entry>()
  private readonly file: string

  constructor(dir: string) {
    this.file = join(dir, 'local-files.json')
  }

  async load(): Promise<void> {
    try {
      for (const e of JSON.parse(await readFile(this.file, 'utf8')) as Entry[]) {
        const track = cleanTrack(e.track)
        if (track && typeof e.path === 'string') this.entries.set(track.ref, { path: e.path, mtime: Number(e.mtime), track })
      }
    } catch {
      // Noch nichts eingelesen
    }
  }

  async scan(folders: string[]): Promise<Track[]> {
    const paths = new Set<string>()
    for (const folder of folders) {
      await walk(folder, paths)
    }
    const list = [...paths].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    const out: (Track | null)[] = new Array(list.length).fill(null)
    let next = 0
    const work = async (): Promise<void> => {
      while (next < list.length) {
        const i = next++
        out[i] = await this.read(list[i]!).catch(() => null)
      }
    }
    await Promise.all(Array.from({ length: 6 }, work))
    await writeFile(this.file, JSON.stringify([...this.entries.values()]), 'utf8')
    return out.filter((t): t is Track => t !== null)
  }

  private async read(path: string): Promise<Track> {
    const ref = createHash('sha1').update(path.toLowerCase()).digest('hex').slice(0, 16)
    const mtime = (await stat(path)).mtimeMs
    const known = this.entries.get(ref)
    if (known?.mtime === mtime) return known.track
    // Unlesbare Tags sind kein Grund, die Datei zu verstecken
    const meta = await parseFile(path, { duration: true }).catch(() => null)
    const names = meta?.common.artists ?? (meta?.common.artist ? [meta.common.artist] : [])
    const track: Track = {
      id: `local:${ref}`, source: 'local', ref,
      title: meta?.common.title || basename(path, extname(path)),
      artists: names.map((name) => ({ name })),
      duration: meta?.format.duration ?? 0,
      ...(meta?.common.album ? { album: { name: meta.common.album } } : {}),
      ...(meta?.common.picture?.length ? { cover: `kulisse://media/cover/${ref}` } : {}),
    }
    this.entries.set(ref, { path, mtime, track })
    return track
  }

  path(ref: string): { path: string; type: string } | undefined {
    const path = this.entries.get(ref)?.path
    return path ? { path, type: TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream' } : undefined
  }

  async cover(ref: string): Promise<{ data: Uint8Array; type: string } | undefined> {
    const path = this.entries.get(ref)?.path
    if (!path) return undefined
    const picture = selectCover((await parseFile(path)).common.picture)
    return picture ? { data: picture.data, type: picture.format } : undefined
  }
}
