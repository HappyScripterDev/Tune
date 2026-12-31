import { plain } from '@shared/match'
import { AppError } from './errors'
import { request } from './http'

interface Found { results?: { artistName?: unknown; primaryGenreName?: unknown }[] }

/** Only for exactly the same name, otherwise an unknown band would get someone else's genre */
export const pickGenre = (artist: string, found: Found): string => {
  const hit = found.results?.find((r) => typeof r.artistName === 'string' && plain(r.artistName) === plain(artist))
  return typeof hit?.primaryGenreName === 'string' ? hit.primaryGenreName.slice(0, 60) : ''
}

/** An artist's genre from Apple's free music search. Empty if it does not know them. */
export async function genre(artist: string): Promise<string> {
  const r = await request(`https://itunes.apple.com/search?${new URLSearchParams({ term: artist, entity: 'musicArtist', limit: '5', country: 'US' })}`)
  if (!r.ok) throw new AppError('throttled')
  return pickGenre(artist, (await r.json()) as Found)
}
