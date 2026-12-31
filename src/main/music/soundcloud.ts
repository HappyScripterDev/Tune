import type { ImportResult, Track } from '@shared/types'
import { cleanTrack } from '@shared/validate'
import { AppError } from '../errors'
import { request } from '../http'

/** This is how the official widget hands out its tracks. In long lists only the first ones are complete. */
export interface WidgetSound { id?: number; title?: string; duration?: number; permalink_url?: string; artwork_url?: string | null; user?: { username?: string; avatar_url?: string } }

interface OEmbed { title?: string; author_name?: string; thumbnail_url?: string }

const oembed = async (url: string): Promise<OEmbed> => {
  const res = await request(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(url)}`)
  if (!res.ok) throw new AppError('not-found')
  return res.json() as Promise<OEmbed>
}

const withoutAuthor = (e: OEmbed): string => (e.author_name && e.title?.endsWith(` by ${e.author_name}`) ? e.title.slice(0, -4 - e.author_name.length) : (e.title ?? 'SoundCloud'))

export async function importSoundcloud(url: string, sounds: (url: string) => Promise<WidgetSound[]>): Promise<ImportResult> {
  const [info, list] = await Promise.all([oembed(url), sounds(url)])
  const tracks: (Track | null)[] = new Array(list.length).fill(null)
  let next = 0
  const work = async (): Promise<void> => {
    while (next < list.length) {
      const i = next++
      const s = list[i]
      if (!s || !Number.isInteger(s.id)) continue
      let { title } = s
      let artist = s.user?.username
      let cover = s.artwork_url ?? s.user?.avatar_url
      if (!title) {
        const e = await oembed(`https://api.soundcloud.com/tracks/${s.id}`).catch(() => null)
        if (!e) continue
        ;[title, artist, cover] = [withoutAuthor(e), e.author_name, e.thumbnail_url]
      }
      const ref = `https://api.soundcloud.com/tracks/${s.id}`
      tracks[i] = cleanTrack({
        id: `soundcloud:${ref}`, source: 'soundcloud', ref, title: title!, artists: artist ? [{ name: artist }] : [],
        duration: Math.round((Number(s.duration) || 0) / 1000), ...(typeof cover === 'string' ? { cover: cover.replace(/-(large|t\d+x\d+)\./, '-t500x500.') } : {}),
      })
    }
  }
  await Promise.all([work(), work(), work()])
  const found = tracks.filter((t): t is Track => t !== null)
  if (found.length === 0) throw new AppError('not-found')
  return { title: withoutAuthor(info), tracks: found, truncated: false, missing: list.length - found.length }
}
