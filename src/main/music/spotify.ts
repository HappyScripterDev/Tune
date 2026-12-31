import type { ImportResult, Track } from '@shared/types'
import { AppError } from '../errors'
import { request } from '../http'

const LIMIT = 100

interface Item { uri?: string; title?: string; subtitle?: string; duration?: number }

/** Liest die oeffentliche Einbettungsseite. Mehr als 100 Titel zeigt Spotify dort nicht. */
export async function importSpotify(kind: 'playlist' | 'album' | 'track', id: string): Promise<ImportResult> {
  const res = await request(`https://open.spotify.com/embed/${kind}/${id}`)
  if (!res.ok) throw new AppError('not-found')
  return parseEmbed(await res.text(), kind)
}

export function parseEmbed(html: string, kind: 'playlist' | 'album' | 'track'): ImportResult {
  const json = /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(html)?.[1]
  if (!json) throw new AppError('not-found')
  let entity
  try {
    entity = JSON.parse(json).props?.pageProps?.state?.data?.entity
  } catch {
    throw new AppError('not-found')
  }
  if (!entity) throw new AppError('not-found')

  const images: { url?: string; maxWidth?: number }[] = entity.visualIdentity?.image ?? entity.coverArt?.sources ?? []
  const cover = [...images].sort((a, b) => (b.maxWidth ?? 0) - (a.maxWidth ?? 0))[0]?.url
  const items: Item[] = kind === 'track' ? [{ uri: entity.uri, title: entity.title ?? entity.name, subtitle: entity.artists?.map((a: { name: string }) => a.name).join(', '), duration: entity.duration }] : (entity.trackList ?? [])
  const tracks = items.flatMap((item): Track[] => {
    const ref = /^spotify:track:([A-Za-z0-9]{22})$/.exec(item.uri ?? '')?.[1]
    if (!ref || !item.title) return []
    return [{
      id: `spotify:${ref}`, source: 'spotify', ref, title: item.title,
      artists: (item.subtitle ?? '').split(/,\s*/).filter(Boolean).map((name) => ({ name: name.replaceAll('\u00a0', ' ') })),
      duration: Math.round((item.duration ?? 0) / 1000),
      // In Playlists gehoert das Bild zur Playlist, nicht zum Song. Das richtige Cover kommt beim ersten Abspielen.
      ...(cover && kind !== 'playlist' ? { cover } : {}),
      ...(kind === 'album' ? { album: { name: entity.name } } : {}),
    }]
  })
  if (tracks.length === 0) throw new AppError('not-found')
  return { title: entity.name ?? entity.title ?? 'Spotify', tracks, truncated: kind === 'playlist' && items.length >= LIMIT, missing: items.length - tracks.length }
}
