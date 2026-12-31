export type MusicLink =
  | { source: 'youtube'; kind: 'playlist' | 'video'; id: string }
  | { source: 'spotify'; kind: 'playlist' | 'album' | 'track'; id: string }
  | { source: 'soundcloud'; url: string }

export const SHARE_PAGE = 'https://happyscripterdev.github.io/Tune/open/'
/** The packed part of a link shared from Tune, from the web page or as tune:// */
export const sharePart = (input: string): string | null => /^\s*(?:tune:\/\/open\/|https:\/\/happyscripterdev\.github\.io\/Tune\/open\/?#)([\w-]{8,100000})\/?\s*$/i.exec(input)?.[1] ?? null

/** A known site, but maybe a channel or artist that Tune cannot import */
export const isMusicHost = (input: string): boolean => /^\s*(https?:\/\/)?([\w-]+\.)*(youtube\.com|youtu\.be|spotify\.com|soundcloud\.com)(\/|$)/i.test(input)

export function parseLink(input: string): MusicLink | null {
  const text = input.trim()
  const uri = /^spotify:(playlist|album|track):([A-Za-z0-9]{22})$/.exec(text)
  if (uri) return { source: 'spotify', kind: uri[1] as 'playlist', id: uri[2]! }

  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, '')
  const parts = url.pathname.split('/').filter(Boolean)

  if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtu.be') {
    const list = url.searchParams.get('list')
    // RD… are personal radio mixes without a fixed track list
    if (list && /^[\w-]{10,}$/.test(list) && !list.startsWith('RD')) return { source: 'youtube', kind: 'playlist', id: list }
    const video = host === 'youtu.be' ? parts[0] : (url.searchParams.get('v') ?? (parts[0] === 'shorts' ? parts[1] : null))
    return video && /^[\w-]{11}$/.test(video) ? { source: 'youtube', kind: 'video', id: video } : null
  }
  if (host === 'open.spotify.com') {
    const at = parts.findIndex((p) => p === 'playlist' || p === 'album' || p === 'track')
    const id = parts[at + 1]
    return at >= 0 && id && /^[A-Za-z0-9]{22}$/.test(id) ? { source: 'spotify', kind: parts[at] as 'playlist', id } : null
  }
  if (host === 'soundcloud.com' && parts.length > 0) return { source: 'soundcloud', url: `https://soundcloud.com/${parts.join('/')}` }
  if (host === 'on.soundcloud.com' && parts.length === 1) return { source: 'soundcloud', url: `https://on.soundcloud.com/${parts[0]}` }
  return null
}
