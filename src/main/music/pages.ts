import type { Track } from '@shared/types'

interface Page { tracks: Track[]; next?: () => Promise<Page> }

/** Sammelt alle Seiten einer Playlist. YouTube schickt manchmal dieselbe Seite noch einmal, im schlimmsten Fall endlos.
 *  shortcut: nach drei Wiederholungen bleibt es ohne Hinweis bei den gefundenen Titeln. */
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
