import type { Collection, CollectionDetail, SearchKind, SearchResult, Track } from '@shared/types'

/** Everything the app needs from a music catalogue. To swap the source, implement this interface. */
export interface MusicSource {
  search(query: string, kind: SearchKind): Promise<SearchResult>
  collection(id: string): Promise<CollectionDetail>
  home(): Promise<Collection[]>
  related(videoId: string): Promise<Track[]>
  track(videoId: string): Promise<Track>
  /** Many songs at once, in the same order. What no longer exists is left out. */
  tracks(videoIds: string[]): Promise<Track[]>
  /** Other videos of the same song in case one is blocked */
  alternatives(track: Track): Promise<Track[]>
}
