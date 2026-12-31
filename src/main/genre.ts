import { plain } from '@shared/match'
import { AppError } from './errors'
import { request } from './http'

interface Found { results?: { artistName?: unknown; primaryGenreName?: unknown }[] }

/** Nur bei genau gleichem Namen, sonst bekaeme eine unbekannte Band die Richtung einer fremden */
export const pickGenre = (artist: string, found: Found): string => {
  const hit = found.results?.find((r) => typeof r.artistName === 'string' && plain(r.artistName) === plain(artist))
  return typeof hit?.primaryGenreName === 'string' ? hit.primaryGenreName.slice(0, 60) : ''
}

/** Musikrichtung eines Kuenstlers aus Apples freier Musiksuche. Leer, wenn sie ihn nicht kennt. */
export async function genre(artist: string): Promise<string> {
  const r = await request(`https://itunes.apple.com/search?${new URLSearchParams({ term: artist, entity: 'musicArtist', limit: '5', country: 'US' })}`)
  if (!r.ok) throw new AppError('throttled')
  return pickGenre(artist, (await r.json()) as Found)
}
