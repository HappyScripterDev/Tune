import { crossDue, fadeFor } from '@shared/blend'
import { add, current, emptyQueue, next, previous, type Queue, remove, setShuffle, start } from '@shared/queue'
import type { ErrorCode, Found, PlayState, Sound, Track } from '@shared/types'
import { create } from 'zustand'
import { soundDelay } from '../sound/engine'
import { beginLevel } from '../sound/level'
import { playErrorText, texts } from '../i18n'
import { useLibrary } from './library'
import { listen } from './listening'
import { useUi } from './ui'

interface Player {
  queue: Queue
  state: PlayState
  time: number
  duration: number
  /** Zeitpunkt der letzten Zeitangabe, fuer fluessige Lyrics dazwischen */
  at: number
  /** Wann der Einschlaf-Timer ausschaltet, als Uhrzeit */
  sleepAt?: number
  play(tracks: Track[], index: number): void
  /** Einzelner Song aus der Suche, danach passende Songs */
  playWithRelated(track: Track): void
  toggle(): void
  next(): void
  previous(): void
  jump(index: number): void
  seek(time: number): void
  setVolume(volume: number): void
  toggleShuffle(): void
  cycleRepeat(): void
  add(tracks: Track[], where: 'next' | 'end'): void
  remove(key: number): void
  /** 0 schaltet den Einschlaf-Timer ab */
  setSleep(minutes: number): void
}

const isRunning = (state: PlayState): boolean => state === 'playing' || state === 'loading'
export const useCanSkip = (): boolean => usePlayer((s) => next(s.queue, 'skip') !== null)
const MAX_FAILS = 3
let seq = 0
let fails = 0
let loaded = false
let counted = false
let lastId: string | undefined
let looked: string | undefined
let extended: number | undefined

const api = () => window.kulisse.player
/** Gelten die Effekte nur fuer diesen Titel, faengt der naechste wieder neutral an */
const dropsSound = (s: Sound): boolean => !s.keep && (s.tempo !== 1 || s.pitch !== 0 || s.reverb)
/** SoundCloud kennt kein anderes Tempo */
export const rateOf = (track: Track | undefined): number => (track?.source === 'soundcloud' ? 1 : useLibrary.getState().settings.sound.tempo)

export const usePlayer = create<Player>()((set, get) => {
  const learn = (track: Track, found: Found): void => {
    if (!found.match) return
    const patch = { match: found.match, ...(!track.cover && found.cover ? { cover: found.cover } : {}) }
    useLibrary.getState().patchTrack(track.id, patch)
    set((s) => ({ queue: { ...s.queue, items: s.queue.items.map((i) => (i.track.id === track.id ? { ...i, track: { ...i.track, ...patch } } : i)) } }))
  }

  const append = (tracks: Track[]): void => set((s) => {
    const have = new Set(s.queue.items.map((i) => i.track.id))
    return { queue: add(s.queue, tracks.filter((t) => !have.has(t.id)), 'end') }
  })

  /** Beim letzten Titel schon passende Songs anhaengen, damit die Musik nicht aufhoert */
  const extend = async (): Promise<void> => {
    const { queue } = get()
    const now = current(queue)
    const isLast = (q: Queue): boolean => q.repeat === 'off' && q.index === q.items.length - 1 && current(q)?.key === now?.key
    if (!now || extended === now.key || !isLast(queue) || !useLibrary.getState().settings.endless) return
    extended = now.key
    const known = (t: Track): boolean => t.source === 'youtube' || !!t.match
    const seed = known(now.track) ? now.track : (queue.items.findLast((i) => known(i.track))?.track ?? now.track)
    const related = await window.kulisse.music.related(seed)
    if (!related.ok) return void setTimeout(() => (extended = undefined), 20000)
    if (isLast(get().queue)) append(related.value)
  }

  const go = async (queue: Queue | null, why: 'cross' | 'end' | 'skip' = 'skip'): Promise<void> => {
    if (!queue) {
      api().command({ type: 'stop' })
      loaded = false
      set({ state: 'paused', time: 0 })
      return
    }
    const track = current(queue)?.track
    const key = ++seq
    // Aus der Stille heraus gibt es nichts zu ueberblenden
    const quiet = why === 'skip' && !(loaded && isRunning(get().state))
    counted = false
    loaded = true
    const { sound, blend, volume } = useLibrary.getState().settings
    if (track && lastId && !sound.keep && track.id !== lastId) useLibrary.getState().set({ sound: { ...sound, tempo: 1, pitch: 0, linked: false, reverb: false } })
    lastId = track?.id
    set({ queue, state: track ? 'loading' : 'idle', time: 0, duration: track?.duration ?? 0, at: performance.now() })
    if (!track) return api().command({ type: 'stop' })
    const fade = fadeFor(quiet ? { ...blend, mode: 'off' } : blend, why)
    const result = await api().load(track, key, volume, fade, beginLevel(track, key, fade))
    if (result.ok) learn(track, result.value)
    else if (key === seq) failed(result.code)
  }

  /** Kurz vor Schluss: den naechsten Song heraussuchen und rechtzeitig ueber den alten legen */
  const lookAhead = (time: number, duration: number): void => {
    const { queue, state } = get()
    const following = next(queue, 'auto')
    const track = current(queue)?.track
    const upcoming = following && current(following)?.track
    if (!track || !upcoming || state !== 'playing' || duration <= 0) return
    if (duration - time < 30 && upcoming.source === 'spotify' && !upcoming.match && looked !== upcoming.id) {
      looked = upcoming.id
      void api().find(upcoming).then((r) => r.ok && learn(upcoming, r.value))
    }
    const { blend, sound } = useLibrary.getState().settings
    if (!dropsSound(sound) && crossDue(blend, time, duration, track.duration, rateOf(track))) void go(following, 'cross')
  }

  const failed = (code: ErrorCode): void => {
    const { say } = useUi.getState()
    fails++
    // Ohne Netz oder bei gebremster Suche hilft Weiterspringen nicht
    const stop = code === 'offline' || code === 'throttled'
    const following = next(get().queue, 'skip')
    if (stop || fails >= MAX_FAILS || !following) {
      loaded = false
      api().command({ type: 'stop' })
      set({ state: 'paused' })
      say(fails >= MAX_FAILS && !stop ? texts().stopped : playErrorText(code, false))
      fails = 0
      return
    }
    say(playErrorText(code, true))
    void go(following)
  }

  queueMicrotask(() => {
    api().onEvent((event) => {
      if (event.type === 'media') {
        const s = get()
        if (event.action === 'next') s.next()
        else if (event.action === 'previous') s.previous()
        else if ((event.action === 'play') !== isRunning(s.state)) s.toggle()
        return
      }
      if (event.type === 'media-seek') return get().seek(event.time)
      if (event.type === 'sleep') {
        set({ sleepAt: undefined })
        return isRunning(get().state) ? get().toggle() : undefined
      }
      if (event.key !== seq || !loaded) return
      if (event.type === 'state') set({ state: event.state, at: performance.now() })
      else if (event.type === 'time') {
        set({ time: event.time, at: performance.now(), ...(event.duration > 0 ? { duration: event.duration } : {}) })
        if (event.time > 2) fails = 0
        const track = current(get().queue)?.track
        if (!counted && event.time > 10 && track) {
          counted = true
          useLibrary.getState().heard(track)
        }
        if (track && get().state === 'playing') listen(track, seq, event.duration)
        if (event.time > 5) void extend()
        lookAhead(event.time, event.duration)
      } else if (event.type === 'ended') void go(next(get().queue, 'auto'), 'end')
      else failed(event.code)
    })
  })

  return {
    queue: emptyQueue, state: 'idle', time: 0, duration: 0, at: 0,
    play: (tracks, index) => {
      fails = 0
      void go(start(get().queue, tracks, index))
    },
    playWithRelated: async (track) => {
      get().play([track], 0)
      const key = seq
      const related = await window.kulisse.music.related(track)
      if (related.ok && key === seq) append(related.value)
    },
    toggle: () => {
      const { state, queue } = get()
      if (!current(queue)) return
      // Nach dem Neustart geht es an der gemerkten Stelle weiter
      if (!loaded) return get().time > 0 ? get().seek(get().time) : void go(queue)
      const playing = isRunning(state)
      set({ state: playing ? 'paused' : 'playing', at: performance.now() })
      api().command({ type: playing ? 'pause' : 'play' })
    },
    next: () => {
      fails = 0
      const following = next(get().queue, 'skip')
      if (following) void go(following)
    },
    previous: () => {
      fails = 0
      if (get().time > 4) return get().seek(0)
      const before = previous(get().queue)
      if (before) void go(before)
    },
    jump: (index) => {
      fails = 0
      void go({ ...get().queue, index })
    },
    seek: (time) => {
      if (!current(get().queue)) return
      if (!loaded) void go(get().queue)
      set({ time, at: performance.now() })
      api().command({ type: 'seek', time })
    },
    setVolume: (volume) => {
      useLibrary.getState().set({ volume })
      api().command({ type: 'volume', volume })
    },
    toggleShuffle: () => set((s) => ({ queue: setShuffle(s.queue, !s.queue.shuffle) })),
    cycleRepeat: () => set((s) => ({ queue: { ...s.queue, repeat: s.queue.repeat === 'off' ? 'all' : s.queue.repeat === 'all' ? 'one' : 'off' } })),
    add: (tracks, where) => {
      const idle = !current(get().queue)
      const queue = add(get().queue, tracks, where)
      if (idle) void go(queue)
      else set({ queue })
    },
    setSleep: (minutes) => {
      set({ sleepAt: minutes > 0 ? Date.now() + minutes * 60000 : undefined })
      api().command({ type: 'sleep', seconds: minutes * 60 })
    },
    remove: (key) => {
      const before = get().queue
      const queue = remove(before, key)
      if (current(before)?.key !== key) return set({ queue })
      // War Pause oder kommt nichts mehr, bleibt es still
      if (isRunning(get().state) && before.index < queue.items.length) return void go(queue)
      api().command({ type: 'stop' })
      loaded = false
      set({ queue, state: current(queue) ? 'paused' : 'idle', time: 0, duration: current(queue)?.track.duration ?? 0 })
    },
  }
})

export const useCurrent = (): Track | undefined => usePlayer((s) => current(s.queue)?.track)

export const livePosition = (): number => {
  const { time, at, state, duration, queue } = usePlayer.getState()
  const rate = rateOf(current(queue)?.track)
  const now = state === 'playing' ? Math.max(0, time + ((performance.now() - at) / 1000 - soundDelay()) * rate) : time
  return duration ? Math.min(now, duration) : now
}
