import { BLEND_MODES, BLEND_SECONDS, defaultBlend } from './blend'
import { parseLink } from './links'
import { BANDS, defaultSound, GAIN, PITCH, starters, TEMPO } from './sound'
import type { ArtistRef, Backup, BarState, Blend, Collection, ErrorCode, Fade, Heard, Library, LyricLine, Mix, Output, OwnPlaylist, PlayerEvent, PlayState, Presence, Session, Settings, Size, Sound, SoundProfile, Source, Track, YearStats } from './types'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max = 500): string | undefined => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : undefined)
const num = (v: unknown, min: number, max: number, or: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : or)
const list = <T>(v: unknown, clean: (x: unknown) => T | null, max: number): T[] =>
  Array.isArray(v) ? v.slice(0, max).flatMap((x) => clean(x) ?? []) : []

const REF: Record<Source, RegExp> = {
  youtube: /^[\w-]{11}$/,
  spotify: /^[A-Za-z0-9]{22}$/,
  soundcloud: /^https:\/\/(api\.)?soundcloud\.com\/[^\s"'<>]+$/,
  local: /^[a-f0-9]{16}$/,
}

export const cleanCover = (v: unknown): string | undefined => {
  const s = str(v, 2000)
  return s && /^(https:\/\/|kulisse:\/\/media\/cover\/)/.test(s) ? s : undefined
}

const cleanArtist = (v: unknown): ArtistRef | null => {
  const name = isObj(v) ? str(v.name) : undefined
  return name ? { name, ...(isObj(v) && str(v.id, 80) ? { id: v.id as string } : {}) } : null
}

export function cleanTrack(v: unknown): Track | null {
  if (!isObj(v)) return null
  const source = v.source as Source
  const ref = str(v.ref, 1000)
  const title = str(v.title)
  if (!ref || !title || !Object.hasOwn(REF, String(source)) || !REF[source].test(ref)) return null
  const cover = cleanCover(v.cover)
  const albumName = isObj(v.album) ? str(v.album.name) : undefined
  const albumId = isObj(v.album) ? str(v.album.id, 80) : undefined
  const match = str(v.match, 11)
  return {
    id: `${source}:${ref}`, source, ref, title,
    artists: list(v.artists, cleanArtist, 30),
    duration: num(v.duration, 0, 86400, 0),
    ...(cover ? { cover } : {}),
    ...(albumName ? { album: { name: albumName, ...(albumId ? { id: albumId } : {}) } } : {}),
    ...(match && REF.youtube.test(match) ? { match } : {}),
  }
}

export const isCollectionId = (v: unknown): v is string => typeof v === 'string' && /^yt:[\w-]{10,100}$/.test(v)

const cleanCollection = (v: unknown): Collection | null => {
  if (!isObj(v) || !isCollectionId(v.id)) return null
  const title = str(v.title)
  if (!title || !['playlist', 'album', 'artist'].includes(String(v.kind))) return null
  const cover = cleanCover(v.cover)
  return { id: v.id, kind: v.kind as Collection['kind'], title, subtitle: str(v.subtitle) ?? '', ...(cover ? { cover } : {}) }
}

const cleanPlaylist = (v: unknown): OwnPlaylist | null => {
  const id = isObj(v) ? str(v.id, 80) : undefined
  const title = isObj(v) ? str(v.title, 200) : undefined
  if (!isObj(v) || !id || !/^own:[\w-]+$/.test(id) || !title) return null
  const link = str(v.link, 2000)
  return {
    id, title, tracks: list(v.tracks, cleanTrack, 20000), createdAt: num(v.createdAt, 0, Number.MAX_SAFE_INTEGER, 0),
    ...(link && parseLink(link) ? { link, known: list(v.known, (x) => str(x, 1100) ?? null, 20000) } : {}),
  }
}

export const SIZES: Size[] = ['small', 'normal', 'large']
export const GLOWS: Settings['glow'][] = ['dim', 'normal', 'bright']
export const LYRICS_SHIFT = 5
const size = (v: unknown): Size => SIZES.find((s) => s === v) ?? 'normal'

export const defaultSettings: Settings = { language: 'de', reduceMotion: false, wallpaper: false, folders: [], volume: 0.7, sound: defaultSound, blend: defaultBlend, bar: true, barLyrics: true, barAt: null, output: null, level: true, endless: true, discord: false, discordId: '', resume: true, tray: false, size: 'normal', beams: true, glow: 'normal', lyricsSize: 'normal', lyricsShift: 0, mixes: true }

function cleanSound(v: unknown): Sound {
  const s = isObj(v) ? v : {}
  const gains = Array.isArray(s.gains) ? s.gains : []
  return {
    tempo: num(s.tempo, TEMPO.min, TEMPO.max, 1), pitch: num(s.pitch, -PITCH, PITCH, 0), linked: s.linked === true, keep: s.keep !== false,
    reverb: s.reverb === true, room: num(s.room, 0, 1, defaultSound.room), eq: s.eq === true, gains: BANDS.map((_, i) => num(gains[i], -GAIN, GAIN, 0)),
  }
}

const cleanProfile = (v: unknown): SoundProfile | null => {
  const id = isObj(v) ? str(v.id, 80) : undefined
  const name = isObj(v) ? str(v.name, 200) : undefined
  return isObj(v) && id && name ? { id, name, sound: cleanSound(v.sound) } : null
}

const cleanHeard = (v: unknown): Heard | null => {
  const track = isObj(v) ? cleanTrack(v.track) : null
  return isObj(v) && track ? { track, plays: num(v.plays, 0, 1e6, 0), seconds: num(v.seconds, 0, 1e9, 0) } : null
}
const cleanYear = (v: unknown): YearStats | null => (isObj(v) && Number.isInteger(v.year) ? { year: v.year as number, tracks: list(v.tracks, cleanHeard, 50000) } : null)

/** The oldest measurements go first */
const cleanLevels = (v: unknown): Record<string, number> =>
  Object.fromEntries(Object.entries(isObj(v) ? v : {}).filter((e): e is [string, number] => e[0].length <= 1100 && typeof e[1] === 'number' && Number.isFinite(e[1])).slice(-5000))

const cleanGenres = (v: unknown): Record<string, string> =>
  Object.fromEntries(Object.entries(isObj(v) ? v : {}).filter((e): e is [string, string] => e[0].length <= 500 && typeof e[1] === 'string' && e[1].length <= 60).slice(-3000))

const MIXES: Mix['kind'][] = ['genre', 'artist', 'discover', 'favourites']
const cleanMix = (v: unknown): Mix | null => {
  const id = isObj(v) ? str(v.id, 600) : undefined
  const kind = isObj(v) ? MIXES.find((k) => k === v.kind) : undefined
  return isObj(v) && id?.startsWith('mix:') && kind ? { id, kind, name: str(v.name) ?? '', tracks: list(v.tracks, cleanTrack, 100) } : null
}

export function cleanSession(v: unknown): Session | null {
  if (!isObj(v)) return null
  const tracks = list(v.tracks, cleanTrack, 20000)
  // If a track is missing, the positions no longer fit
  if (tracks.length === 0 || !Array.isArray(v.tracks) || tracks.length !== v.tracks.length) return null
  const place = (x: unknown): number | null => (Number.isInteger(x) && (x as number) >= 0 && (x as number) < tracks.length ? (x as number) : null)
  return { tracks, index: place(v.index) ?? 0, time: num(v.time, 0, 86400, 0), repeat: v.repeat === 'all' || v.repeat === 'one' ? v.repeat : 'off', shuffle: v.shuffle === true, original: [...new Set(list(v.original, place, 20000))] }
}

export const cleanBackup = (v: unknown): Backup | null =>
  isObj(v) && v.app === 'tune' && Array.isArray(v.playlists) ? { likes: list(v.likes, cleanTrack, 50000), playlists: list(v.playlists, cleanPlaylist, 2000) } : null

export const isDiscordId = (v: unknown): v is string => typeof v === 'string' && /^\d{17,20}$/.test(v)
export function cleanPresence(v: unknown): Presence | null {
  const title = isObj(v) ? str(v.title) : undefined
  if (!isObj(v) || !title) return null
  const cover = cleanCover(v.cover)
  const album = str(v.album)
  const time = (x: unknown): number => Math.round(num(x, 0, Number.MAX_SAFE_INTEGER, 0))
  return { title, artist: str(v.artist) ?? '', ...(album ? { album } : {}), ...(cover?.startsWith('https://') ? { cover } : {}), start: time(v.start), end: time(v.end) }
}

export const cleanLines = (v: unknown): LyricLine[] | null =>
  Array.isArray(v) ? list(v, (l) => (isObj(l) && typeof l.text === 'string' && typeof l.start === 'number' && Number.isFinite(l.start) ? { text: l.text.slice(0, 500), start: l.start } : null), 3000) : null

const cleanOutput = (v: unknown): Output | null => {
  const id = isObj(v) ? str(v.id, 200) : undefined
  const label = isObj(v) ? str(v.label, 300) : undefined
  return id && label ? { id, label } : null
}

function cleanBlend(v: unknown): Blend {
  const b = isObj(v) ? v : {}
  return { mode: BLEND_MODES.find((m) => m === b.mode) ?? defaultBlend.mode, seconds: num(b.seconds, BLEND_SECONDS.min, BLEND_SECONDS.max, defaultBlend.seconds) }
}

export function cleanFade(v: unknown): Fade {
  const f = isObj(v) ? v : {}
  return { out: num(f.out, 0, BLEND_SECONDS.max, 0), in: num(f.in, 0, BLEND_SECONDS.max, 0), hold: f.hold === true }
}

export function cleanBar(v: unknown): BarState | null {
  const title = isObj(v) ? str(v.title) : undefined
  if (!isObj(v) || !title) return null
  const cover = cleanCover(v.cover)
  return {
    title, artist: str(v.artist) ?? '', ...(cover ? { cover } : {}), playing: v.playing === true, liked: v.liked === true, canSkip: v.canSkip === true,
    progress: num(v.progress, 0, 1, 0), language: v.language === 'en' ? 'en' : 'de', reduce: v.reduce === true,
    time: num(v.time, 0, 86400, 0), rate: num(v.rate, TEMPO.min, TEMPO.max, 1),
  }
}

export function cleanLibrary(v: unknown): Library {
  const o = isObj(v) ? v : {}
  const s = isObj(o.settings) ? o.settings : {}
  return {
    version: 1,
    likes: list(o.likes, cleanTrack, 50000),
    playlists: list(o.playlists, cleanPlaylist, 2000),
    albums: list(o.albums, cleanCollection, 5000),
    history: list(o.history, cleanTrack, 100),
    // People who never had any get two to try out
    profiles: Array.isArray(o.profiles) ? list(o.profiles, cleanProfile, 100) : starters,
    stats: list(o.stats, cleanYear, 3),
    levels: cleanLevels(o.levels),
    genres: cleanGenres(o.genres),
    mixes: { day: (isObj(o.mixes) && str(o.mixes.day, 10)) || '', items: list(isObj(o.mixes) ? o.mixes.items : [], cleanMix, 20) },
    settings: {
      language: s.language === 'en' ? 'en' : 'de',
      reduceMotion: s.reduceMotion === true,
      wallpaper: s.wallpaper === true,
      folders: list(s.folders, (f) => str(f, 1000) ?? null, 100),
      volume: num(s.volume, 0, 1, defaultSettings.volume),
      sound: cleanSound(s.sound),
      blend: cleanBlend(s.blend),
      bar: s.bar !== false,
      barLyrics: s.barLyrics !== false,
      barAt: isObj(s.barAt) && Number.isFinite(s.barAt.x) && Number.isFinite(s.barAt.y) ? { x: s.barAt.x as number, y: s.barAt.y as number } : null,
      output: cleanOutput(s.output),
      level: s.level !== false,
      endless: s.endless !== false,
      discord: s.discord === true,
      discordId: isDiscordId(s.discordId) ? s.discordId : '',
      resume: s.resume !== false,
      tray: s.tray === true,
      size: size(s.size),
      beams: s.beams !== false,
      glow: GLOWS.find((g) => g === s.glow) ?? 'normal',
      lyricsSize: size(s.lyricsSize),
      lyricsShift: num(s.lyricsShift, -LYRICS_SHIFT, LYRICS_SHIFT, 0),
      mixes: s.mixes !== false,
    },
  }
}

const STATES: PlayState[] = ['idle', 'loading', 'playing', 'paused']
const CODES: ErrorCode[] = ['offline', 'unplayable', 'bad-file', 'unknown']
const ACTIONS = ['play', 'pause', 'next', 'previous'] as const

/** Scripts from YouTube and SoundCloud run in the player window, so every message is rebuilt from scratch. */
export function cleanPlayerEvent(v: unknown): PlayerEvent | null {
  if (!isObj(v)) return null
  const seconds = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0
  if (v.type === 'media') {
    const action = ACTIONS.find((a) => a === v.action)
    return action ? { type: 'media', action } : null
  }
  if (v.type === 'media-seek') return seconds(v.time) ? { type: 'media-seek', time: v.time } : null
  if (v.type === 'sleep') return { type: 'sleep' }
  if (!Number.isInteger(v.key)) return null
  const key = v.key as number
  if (v.type === 'ended') return { type: 'ended', key }
  if (v.type === 'time') return seconds(v.time) && seconds(v.duration) ? { type: 'time', key, time: v.time, duration: v.duration } : null
  if (v.type === 'state') {
    const state = STATES.find((s) => s === v.state)
    return state ? { type: 'state', key, state } : null
  }
  if (v.type === 'error') return { type: 'error', key, code: CODES.find((c) => c === v.code) ?? 'unknown' }
  return null
}
