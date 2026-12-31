import type { Collection, CollectionDetail, SearchKind, SearchResult, Track } from '@shared/types'

/** Alles, was die App von einem Musikkatalog braucht. Zum Austauschen nur diese Schnittstelle neu bauen. */
export interface MusicSource {
  search(query: string, kind: SearchKind): Promise<SearchResult>
  collection(id: string): Promise<CollectionDetail>
  home(): Promise<Collection[]>
  related(videoId: string): Promise<Track[]>
  track(videoId: string): Promise<Track>
  /** Andere Videos desselben Songs, falls eines gesperrt ist */
  alternatives(track: Track): Promise<Track[]>
}
