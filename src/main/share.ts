import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { SHARE_PAGE } from '@shared/links'
import type { Track } from '@shared/types'
import { cleanTrack, isCollectionId } from '@shared/validate'

/** Browsers hand at most about 2000 characters to a program, and a Discord message holds no more either */
const MAX_LINK = 1900
const MAX_TEXT = 200_000
const MAX_TRACKS = 1000
const SOUNDCLOUD = 'https://api.soundcloud.com/tracks/'

/** YouTube songs are only their ID, the title comes from YouTube. Others carry what is needed to show them:
 *  source, reference, title, artists, seconds, cover */
type Item = string | [string, string, string, string[], number, string?]
interface Packed { v: 1; n: string; c?: string; t?: Item[] }
export interface Shared { title: string; collection?: string; items: (string | Track)[] }

const packTrack = (t: Track): Item | null => {
  const video = t.source === 'youtube' ? t.ref : t.source === 'spotify' ? t.match : undefined
  if (video) return video
  const artists = t.artists.map((a) => a.name)
  if (t.source === 'spotify') return ['p', t.ref, t.title, artists, t.duration]
  // Your own files exist only on your PC
  return t.source === 'soundcloud' ? ['s', t.ref.replace(SOUNDCLOUD, ''), t.title, artists, t.duration, t.cover ?? ''] : null
}

/** The whole content sits in the link itself, so sharing needs no server. `null`: too much for one link. */
export function packShare(title: string, tracks: Track[], collection?: string): { link: string; missing: number } | null {
  const items = tracks.map(packTrack).filter((i) => i !== null)
  const packed: Packed = collection ? { v: 1, n: title, c: collection } : { v: 1, n: title, t: items }
  const link = `${SHARE_PAGE}#${deflateRawSync(JSON.stringify(packed), { level: 9 }).toString('base64url')}`
  return link.length > MAX_LINK ? null : { link, missing: collection ? 0 : tracks.length - items.length }
}

/** Links come from strangers, so everything is checked again */
export function readShare(data: string): Shared | null {
  let packed: Partial<Packed>
  try {
    packed = JSON.parse(inflateRawSync(Buffer.from(data, 'base64url'), { maxOutputLength: MAX_TEXT }).toString('utf8')) as Partial<Packed>
  } catch {
    return null
  }
  const title = typeof packed?.n === 'string' ? packed.n.trim().slice(0, 200) : ''
  if (packed?.v !== 1 || !title) return null
  if (isCollectionId(packed.c)) return { title, collection: packed.c, items: [] }
  const items = (Array.isArray(packed.t) ? packed.t : []).slice(0, MAX_TRACKS).flatMap((item: unknown): (string | Track)[] => {
    if (typeof item === 'string') return /^[\w-]{11}$/.test(item) ? [item] : []
    if (!Array.isArray(item)) return []
    const [kind, ref, name, artists, duration, cover] = item as unknown[]
    const soundcloud = kind === 's'
    const track = (soundcloud || kind === 'p') && typeof ref === 'string' ? cleanTrack({
      source: soundcloud ? 'soundcloud' : 'spotify', ref: soundcloud && !ref.startsWith('https://') ? SOUNDCLOUD + ref : ref, title: name, duration,
      artists: Array.isArray(artists) ? artists.map((a) => ({ name: a })) : [], 
      // Only pictures from SoundCloud itself, otherwise a link could make Tune call any address
      ...(typeof cover === 'string' && /^https:\/\/[\w-]+\.sndcdn\.com\//.test(cover) ? { cover } : {}),
    }) : null
    return track ? [track] : []
  })
  return items.length > 0 ? { title, items } : null
}
