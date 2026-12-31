import type { Track } from '@shared/types'
import { cleanTrack } from '@shared/validate'

// Read carefully field by field, like everything from YouTube
// biome-ignore lint: any on purpose
type Any = any
const line = (v: Any): string => (v?.runs ?? []).map((r: Any) => r.text ?? '').join('')

/** Songs from YouTube Music's queue, the only place that names many IDs in one request */
export const parseQueue = (data: Any): Track[] =>
  (data?.queueDatas ?? []).flatMap(({ content }: Any): Track[] => {
    const song = content?.playlistPanelVideoRenderer ?? content?.playlistPanelVideoWrapperRenderer?.primaryRenderer?.playlistPanelVideoRenderer
    const runs: { text: string; id: string }[] = (song?.longBylineText?.runs ?? []).map((r: Any) => ({ text: r.text ?? '', id: r.navigationEndpoint?.browseEndpoint?.browseId ?? '' }))
    const artists = runs.filter((r) => r.id.startsWith('UC')).map((r) => ({ name: r.text, id: r.id }))
    const album = runs.find((r) => r.id.startsWith('MPRE'))
    const by = line(song?.shortBylineText) || runs[0]?.text
    const cover = [...(song?.thumbnail?.thumbnails ?? [])].sort((a: Any, b: Any) => (b.width ?? 0) - (a.width ?? 0))[0]?.url?.replace(/=w\d+-h\d+.*$/, '=w720-h720-l90-rj')
    const track = cleanTrack({
      source: 'youtube', ref: song?.videoId, title: line(song?.title), artists: artists.length > 0 ? artists : by ? [{ name: by }] : [], cover,
      duration: line(song?.lengthText).split(':').reduce((sum, part) => sum * 60 + (Number(part) || 0), 0), ...(album ? { album: { name: album.text, id: album.id } } : {}),
    })
    return track ? [track] : []
  })
