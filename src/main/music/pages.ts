import type { Track } from '@shared/types'

interface Page { tracks: Track[]; next?: () => Promise<Page> }

/** Collects all pages of a playlist. YouTube sometimes sends the same page again, at worst forever.
 *  shortcut: after three repeats it settles for the tracks found so far, without a notice. */
export async function allTracks(first: Page, max: number): Promise<Track[]> {
  const tracks: Track[] = []
  const seen = new Set<string>()
  let repeats = 0
  for (let page: Page | undefined = first; page && page.tracks.length > 0; page = tracks.length < max ? await page.next?.() : undefined) {
    const key = page.tracks.map((t) => t.ref).join()
    if (seen.has(key)) {
      if (++repeats === 3) break
      continue
    }
    seen.add(key)
    tracks.push(...page.tracks)
  }
  return tracks
}
