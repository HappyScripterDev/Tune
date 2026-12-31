import type { AccountState } from './account'

export type Source = 'youtube' | 'soundcloud' | 'local' | 'spotify'

export interface ArtistRef {
  name: string
  id?: string
}

export interface Track {
  /** `${source}:${ref}`, unique across the app */
  id: string
  source: Source
  /** YouTube video ID, SoundCloud address, file ID or Spotify ID */
  ref: string
  title: string
  artists: ArtistRef[]
  album?: { name: string; id?: string }
  /** Seconds, 0 = unknown */
  duration: number
  cover?: string
  /** YouTube video ID once a Spotify track has been matched */
  match?: string
}

export type CollectionKind = 'playlist' | 'album' | 'artist'

export interface Collection {
  /** `yt:…` from YouTube Music, `own:…` own playlist, `folder:…` music folder */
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
  /** Source of an imported playlist while it should fetch new tracks */
  link?: string
  /** Everything the source has ever delivered. What was deleted from it does not come back. */
  known?: string[]
}

export interface Heard { track: Track; plays: number; seconds: number }
export interface YearStats { year: number; tracks: Heard[] }
export interface SoundProfile { id: string; name: string; sound: Sound }

/** Song, position and queue on closing */
export interface Session { tracks: Track[]; index: number; time: number; repeat: 'off' | 'all' | 'one'; shuffle: boolean; original: number[] }

/** Playlists as a file */
export interface Backup { likes: Track[]; playlists: OwnPlaylist[] }

/** What friends see on Discord. Times in milliseconds since 1970. */
export interface Presence { title: string; artist: string; album?: string; cover?: string; start: number; end: number }
export type DiscordState = 'off' | 'connected' | 'not-running' | 'bad-id'

export type Language = 'de' | 'en'

export interface Sound {
  tempo: number
  /** Semitones */
  pitch: number
  /** Tempo and pitch together, like vinyl */
  linked: boolean
  /** Tempo, pitch and reverb for the next tracks too */
  keep: boolean
  reverb: boolean
  room: number
  eq: boolean
  gains: number[]
}

/** Transition to the next track: `in` only fades in, `fade` out first and then in, `cross` plays both at once */
export interface Blend { mode: 'off' | 'in' | 'fade' | 'cross'; seconds: number }
/** Fade for a track change in seconds. `hold`: the old track keeps playing until the new one can really be heard. */
export interface Fade { out: number; in: number; hold: boolean }

/** What the small bar shows while the window is minimised */
export interface BarState { title: string; artist: string; cover?: string; playing: boolean; liked: boolean; canSkip: boolean; progress: number; language: Language; reduce: boolean; /** Position in the track for the lyrics */ time: number; rate: number }
/** Where the sound comes out. Windows sometimes gives a device a new ID, its name helps to find it again. */
export interface Output { id: string; label: string }
export type BarAction = 'toggle' | 'next' | 'previous' | 'like'

export type Size = 'small' | 'normal' | 'large'

export interface Settings {
  sound: Sound
  blend: Blend
  /** Bar while minimised */
  bar: boolean
  /** Current lyrics line in the bar */
  barLyrics: boolean
  /** Where the bar was dragged to. Only the main process changes this. */
  barAt: { x: number; y: number } | null
  /** `null`: whatever the system uses */
  output: Output | null
  /** Same loudness for all tracks */
  level: boolean
  /** Keep playing matching songs after the last track */
  endless: boolean
  discord: boolean
  /** Own application from the Discord developer portal, only from versions before 1.1 */
  discordId: string
  language: Language
  reduceMotion: boolean
  /** Bring back the last song and queue at startup */
  resume: boolean
  /** Closing the window keeps the music playing, Tune moves next to the clock */
  tray: boolean
  /** Size of the whole interface */
  size: Size
  /** Moving spotlights behind the stage while music plays */
  beams: boolean
  /** Brightness of the background */
  glow: 'dim' | 'normal' | 'bright'
  lyricsSize: Size
  /** Seconds, positive shows the lyrics earlier */
  lyricsShift: number
  /** Build mixtapes every day. Off also stops the genre lookup. */
  mixes: boolean
  /** The user picked a background image, set through the image dialog */
  wallpaper: boolean
  folders: string[]
  volume: number
}

/** Playlist put together automatically. `name` is a genre or an artist, depending on the kind. */
export interface Mix { id: string; kind: 'genre' | 'artist' | 'discover' | 'favourites'; name: string; tracks: Track[] }

/** A new version waiting on GitHub */
export interface Update { version: string; step: 'ready' | 'loading' | 'installing' | 'failed'; percent: number }

export interface Library {
  version: 1
  likes: Track[]
  playlists: OwnPlaylist[]
  albums: Collection[]
  history: Track[]
  profiles: SoundProfile[]
  stats: YearStats[]
  /** Measured loudness per track in LUFS */
  levels: Record<string, number>
  /** Genre per artist, empty = unknown */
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
  /** Shared album, artist or playlist that Tune can open directly */
  id?: string
  title: string
  tracks: Track[]
  /** Without an account Spotify hands out 100 tracks at most */
  truncated: boolean
  /** Tracks that could not be read */
  missing: number
}

export type ErrorCode = 'throttled' | 'offline' | 'unplayable' | 'not-found' | 'bad-link' | 'too-long' | 'unsupported-link' | 'missing-file' | 'bad-file' | 'bad-backup' | 'bad-name' | 'bad-email' | 'bad-password' | 'email-taken' | 'wrong-login' | 'wrong-password' | 'unknown'

export type Result<T> = { ok: true; value: T } | { ok: false; code: ErrorCode }

export type PlayState = 'idle' | 'loading' | 'playing' | 'paused'

export type PlayerEvent =
  | { type: 'state'; key: number; state: PlayState }
  | { type: 'time'; key: number; time: number; duration: number }
  | { type: 'ended'; key: number }
  | { type: 'error'; key: number; code: ErrorCode }
  | { type: 'media'; action: 'play' | 'pause' | 'next' | 'previous' }
  | { type: 'media-seek'; time: number }
  /** The sleep timer has run out */
  | { type: 'sleep' }

export type PlayerSource = { kind: 'youtube'; id: string } | { kind: 'soundcloud'; url: string } | { kind: 'file'; url: string }

export type PlayerCommand =
  | { type: 'load'; key: number; source: PlayerSource; meta: { title: string; artist: string; album: string; cover?: string }; volume: number; paused: boolean; at: number; fade: number; level: number }
  /** Makes room for the next track */
  | ({ type: 'leave' } & Fade)
  /** `tail`: every track fades out this long at its end. `two`: the second YouTube player is needed. */
  | { type: 'blend'; tail: number; two: boolean }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'stop' }
  | { type: 'seek'; time: number }
  | { type: 'volume'; volume: number }
  | { type: 'rate'; rate: number; linked: boolean }
  /** Levelling for loud and quiet tracks, as a factor */
  | { type: 'level'; key: number; level: number }
  /** Seconds until switching off, 0 cancels */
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
    /** Saves everything and reloads the interface */
    logout(): Promise<Result<null>>
    password(old: string, next: string): Promise<Result<null>>
  }
  system: {
    /** `null`: this system cannot do it */
    autostart(): Promise<Result<boolean | null>>
    setAutostart(on: boolean): Promise<Result<null>>
    /** Shows the folder with library and settings */
    openData(): Promise<Result<null>>
  }
  update: {
    state(): Promise<{ current: string; next: Update | null }>
    /** `false`: GitHub cannot be reached */
    check(): Promise<Result<boolean>>
    /** Downloads, installs and restarts Tune */
    run(): Promise<Result<null>>
    onChange(listener: (update: Update | null) => void): () => void
  }
  music: {
    search(query: string, kind: SearchKind): Promise<Result<SearchResult>>
    collection(id: string): Promise<Result<CollectionDetail>>
    home(): Promise<Result<Collection[]>>
    related(track: Track): Promise<Result<Track[]>>
    /** Empty if the genre is unknown */
    genre(artist: string): Promise<Result<string>>
  }
  importLink(url: string): Promise<Result<ImportResult>>
  share: {
    /** Copies the link. The number says how many own files it cannot contain. */
    copy(title: string, tracks: Track[], id?: string): Promise<Result<number>>
    /** The link Tune was opened with, once */
    take(): Promise<Result<ImportResult | null>>
    onNew(listener: () => void): () => void
  }
  lyrics(track: Track): Promise<Result<LyricsData>>
  palette(cover: string): Promise<Result<string[]>>
  library: {
    load(): Promise<Library>
    save(library: Library): Promise<Result<null>>
    /** Before closing: save the latest state */
    onFlush(run: () => Promise<void>): void
  }
  session: {
    load(): Promise<Session | null>
    save(session: Session): Promise<Result<null>>
  }
  backup: {
    /** Without `id` all playlists and the liked songs. `false`: cancelled. */
    save(id?: string): Promise<Result<boolean>>
    open(): Promise<Result<Backup | null>>
  }
  discord: {
    /** An empty `id` disconnects */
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
    /** For Spotify tracks the matching YouTube song comes back */
    load(track: Track, key: number, volume: number, fade: Fade, level: number): Promise<Result<Found>>
    /** Looks for the song before the track changes */
    find(track: Track): Promise<Result<Found>>
    command(command: Exclude<PlayerCommand, { type: 'load' | 'leave' }>): void
    onEvent(listener: (event: PlayerEvent) => void): () => void
  }
  sound: {
    /** Listens to the own player. `mute` silences its original. */
    tap(mute: boolean): Promise<Result<null>>
  }
  bar: {
    show(state: BarState | null): void
    lyrics(lines: LyricLine[] | null): void
    /** Back to the top centre of the screen */
    reset(): Promise<Result<null>>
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
