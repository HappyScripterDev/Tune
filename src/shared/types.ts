import type { AccountState } from './account'

export type Source = 'youtube' | 'soundcloud' | 'local' | 'spotify'

export interface ArtistRef {
  name: string
  id?: string
}

export interface Track {
  /** `${source}:${ref}`, eindeutig in der ganzen App */
  id: string
  source: Source
  /** YouTube-Video-ID, SoundCloud-Adresse, Datei-ID oder Spotify-ID */
  ref: string
  title: string
  artists: ArtistRef[]
  album?: { name: string; id?: string }
  /** Sekunden, 0 = unbekannt */
  duration: number
  cover?: string
  /** YouTube-Video-ID, sobald ein Spotify-Titel zugeordnet ist */
  match?: string
}

export type CollectionKind = 'playlist' | 'album' | 'artist'

export interface Collection {
  /** `yt:…` von YouTube Music, `own:…` eigene Playlist, `folder:…` Musikordner */
  id: string
  kind: CollectionKind
  title: string
  subtitle: string
  cover?: string
}

export interface CollectionDetail extends Collection {
  tracks: Track[]
}

export interface OwnPlaylist {
  id: string
  title: string
  tracks: Track[]
  createdAt: number
  /** Quelle einer importierten Playlist, solange sie sich neue Titel holen soll */
  link?: string
  /** Alles, was die Quelle schon einmal geliefert hat. Was davon geloescht wurde, kommt nicht wieder. */
  known?: string[]
}

export interface Heard { track: Track; plays: number; seconds: number }
export interface YearStats { year: number; tracks: Heard[] }
export interface SoundProfile { id: string; name: string; sound: Sound }

/** Lied, Stelle und Warteschlange beim Schliessen */
export interface Session { tracks: Track[]; index: number; time: number; repeat: 'off' | 'all' | 'one'; shuffle: boolean; original: number[] }

/** Playlists als Datei */
export interface Backup { likes: Track[]; playlists: OwnPlaylist[] }

/** Was Freunde bei Discord sehen. Zeiten in Millisekunden seit 1970. */
export interface Presence { title: string; artist: string; album?: string; cover?: string; start: number; end: number }
export type DiscordState = 'off' | 'connected' | 'not-running' | 'bad-id'

export type Language = 'de' | 'en'

export interface Sound {
  tempo: number
  /** Halbtoene */
  pitch: number
  /** Tempo und Tonhoehe gemeinsam, wie bei Vinyl */
  linked: boolean
  /** Tempo, Tonhoehe und Hall auch fuer die naechsten Titel */
  keep: boolean
  reverb: boolean
  room: number
  eq: boolean
  gains: number[]
}

/** Uebergang zum naechsten Titel: `in` blendet nur ein, `fade` erst aus und dann ein, `cross` laesst beide zugleich laufen */
export interface Blend { mode: 'off' | 'in' | 'fade' | 'cross'; seconds: number }
/** Blende fuer einen Titelwechsel in Sekunden. `hold`: der alte Titel spielt weiter, bis der neue wirklich zu hoeren ist. */
export interface Fade { out: number; in: number; hold: boolean }

/** Was die kleine Leiste zeigt, solange das Fenster minimiert ist */
export interface BarState { title: string; artist: string; cover?: string; playing: boolean; liked: boolean; canSkip: boolean; progress: number; language: Language; reduce: boolean; /** Stelle im Titel fuer die Lyrics */ time: number; rate: number }
export type BarAction = 'toggle' | 'next' | 'previous' | 'like'

export interface Settings {
  sound: Sound
  blend: Blend
  /** Leiste beim Minimieren */
  bar: boolean
  /** Aktuelle Lyrics-Zeile in der Leiste */
  barLyrics: boolean
  /** Wohin die Leiste geschoben wurde. Aendert nur der Hauptprozess. */
  barAt: { x: number; y: number } | null
  /** Gleiche Lautstaerke fuer alle Titel */
  level: boolean
  /** Nach dem letzten Titel mit passenden Songs weiterspielen */
  endless: boolean
  discord: boolean
  /** Anwendungs-ID aus dem Discord-Entwicklerportal */
  discordId: string
  language: Language
  reduceMotion: boolean
  /** Dateiname im App-Ordner, gesetzt ueber den Bild-Dialog */
  wallpaper: boolean
  folders: string[]
  volume: number
}

/** Automatisch zusammengestellte Playlist. `name` ist je nach Art Musikrichtung oder Kuenstler. */
export interface Mix { id: string; kind: 'genre' | 'artist' | 'discover' | 'favourites'; name: string; tracks: Track[] }

/** Eine neue Version, die auf GitHub liegt */
export interface Update { version: string; step: 'ready' | 'loading' | 'installing' | 'failed'; percent: number }

export interface Library {
  version: 1
  likes: Track[]
  playlists: OwnPlaylist[]
  albums: Collection[]
  history: Track[]
  profiles: SoundProfile[]
  stats: YearStats[]
  /** Gemessene Lautheit je Titel in LUFS */
  levels: Record<string, number>
  /** Musikrichtung je Kuenstler, leer = unbekannt */
  genres: Record<string, string>
  mixes: { day: string; items: Mix[] }
  settings: Settings
}

export interface LyricWord {
  text: string
  start: number
}

export interface LyricLine {
  text: string
  start: number
  end?: number
  words?: LyricWord[]
}

export type LyricsData =
  | { kind: 'synced'; lines: LyricLine[]; wordSync: boolean }
  | { kind: 'plain'; text: string }
  | { kind: 'instrumental' }
  | { kind: 'none' }

export type SearchKind = 'song' | 'album' | 'artist'

export interface SearchResult {
  tracks: Track[]
  collections: Collection[]
}

export interface ImportResult {
  title: string
  tracks: Track[]
  /** Spotify liefert ohne Konto hoechstens 100 Titel */
  truncated: boolean
  /** Titel, die sich nicht lesen liessen */
  missing: number
}

export type ErrorCode = 'throttled' | 'offline' | 'unplayable' | 'not-found' | 'bad-link' | 'unsupported-link' | 'missing-file' | 'bad-file' | 'bad-backup' | 'bad-name' | 'bad-email' | 'bad-password' | 'email-taken' | 'wrong-login' | 'unknown'

export type Result<T> = { ok: true; value: T } | { ok: false; code: ErrorCode }

export type PlayState = 'idle' | 'loading' | 'playing' | 'paused'

export type PlayerEvent =
  | { type: 'state'; key: number; state: PlayState }
  | { type: 'time'; key: number; time: number; duration: number }
  | { type: 'ended'; key: number }
  | { type: 'error'; key: number; code: ErrorCode }
  | { type: 'media'; action: 'play' | 'pause' | 'next' | 'previous' }
  | { type: 'media-seek'; time: number }
  /** Der Einschlaf-Timer ist abgelaufen */
  | { type: 'sleep' }

export type PlayerSource = { kind: 'youtube'; id: string } | { kind: 'soundcloud'; url: string } | { kind: 'file'; url: string }

export type PlayerCommand =
  | { type: 'load'; key: number; source: PlayerSource; meta: { title: string; artist: string; album: string; cover?: string }; volume: number; paused: boolean; at: number; fade: number; level: number }
  /** Macht Platz fuer den naechsten Titel */
  | ({ type: 'leave' } & Fade)
  /** `tail`: jeder Titel klingt am Ende so lange aus. `two`: der zweite YouTube-Player wird gebraucht. */
  | { type: 'blend'; tail: number; two: boolean }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'stop' }
  | { type: 'seek'; time: number }
  | { type: 'volume'; volume: number }
  | { type: 'rate'; rate: number; linked: boolean }
  /** Ausgleich fuer laute und leise Titel, als Faktor */
  | { type: 'level'; key: number; level: number }
  /** Sekunden bis zum Ausschalten, 0 bricht ab */
  | { type: 'sleep'; seconds: number }

export interface Found {
  match?: string
  cover?: string
}

export interface KulisseApi {
  account: {
    state(): Promise<AccountState>
    register(email: string, password: string, name: string): Promise<Result<null>>
    login(email: string, password: string): Promise<Result<null>>
    /** Sichert alles und laedt die Oberflaeche neu */
    logout(): Promise<Result<null>>
  }
  update: {
    state(): Promise<{ current: string; next: Update | null }>
    /** `false`: GitHub ist nicht erreichbar */
    check(): Promise<Result<boolean>>
    /** Laedt, installiert und startet Tune neu */
    run(): Promise<Result<null>>
    onChange(listener: (update: Update | null) => void): () => void
  }
  music: {
    search(query: string, kind: SearchKind): Promise<Result<SearchResult>>
    collection(id: string): Promise<Result<CollectionDetail>>
    home(): Promise<Result<Collection[]>>
    related(track: Track): Promise<Result<Track[]>>
    /** Leer, wenn die Musikrichtung unbekannt ist */
    genre(artist: string): Promise<Result<string>>
  }
  importLink(url: string): Promise<Result<ImportResult>>
  lyrics(track: Track): Promise<Result<LyricsData>>
  palette(cover: string): Promise<Result<string[]>>
  library: {
    load(): Promise<Library>
    save(library: Library): Promise<Result<null>>
    /** Vor dem Schliessen: letzten Stand sichern */
    onFlush(run: () => Promise<void>): void
  }
  session: {
    load(): Promise<Session | null>
    save(session: Session): Promise<Result<null>>
  }
  backup: {
    /** Ohne `id` alle Playlists und die Lieblingssongs. `false`: abgebrochen. */
    save(id?: string): Promise<Result<boolean>>
    open(): Promise<Result<Backup | null>>
  }
  discord: {
    /** Leere `id` trennt die Verbindung */
    show(id: string, presence: Presence | null): Promise<Result<DiscordState>>
  }
  local: {
    addFolder(): Promise<Result<string | null>>
    scan(): Promise<Result<Track[]>>
  }
  wallpaper: {
    choose(): Promise<Result<boolean>>
    clear(): Promise<Result<null>>
  }
  player: {
    /** Bei Spotify-Titeln kommt der gefundene YouTube-Song zurueck */
    load(track: Track, key: number, volume: number, fade: Fade, level: number): Promise<Result<Found>>
    /** Sucht den Song schon vor dem Titelwechsel */
    find(track: Track): Promise<Result<Found>>
    command(command: Exclude<PlayerCommand, { type: 'load' | 'leave' }>): void
    onEvent(listener: (event: PlayerEvent) => void): () => void
  }
  sound: {
    /** Hoert den eigenen Player mit. `mute` schaltet dabei sein Original stumm. */
    tap(mute: boolean): Promise<Result<null>>
  }
  bar: {
    show(state: BarState | null): void
    lyrics(lines: LyricLine[] | null): void
    onAction(listener: (action: BarAction) => void): () => void
  }
  window: {
    minimize(): void
    toggleMaximize(): void
    close(): void
    onMaximized(listener: (on: boolean) => void): () => void
    setFullscreen(on: boolean): void
    onFullscreen(listener: (on: boolean) => void): () => void
    onVisible(listener: (visible: boolean) => void): () => void
  }
}
