import { ramp, tailGain } from '@shared/blend'
import type { ErrorCode, PlayerCommand, PlayState } from '@shared/types'
import type { PlayerBridge } from '../../preload/player'

interface Backend { play(): void; pause(): void; stop(): void; seek(time: number): void; volume(v: number): void; rate?(): void; time(): { time: number; duration: number } }

interface YtPlayer {
  loadVideoById(video: { videoId: string; startSeconds: number }): void; cueVideoById(video: { videoId: string; startSeconds: number }): void; playVideo(): void; pauseVideo(): void; stopVideo(): void; seekTo(s: number, ahead: boolean): void
  setVolume(v: number): void; setPlaybackRate(rate: number): void; getPlaybackRate(): number; unMute(): void; getCurrentTime(): number; getDuration(): number
}
interface ScWidget {
  bind(event: string, run: (data: { currentPosition: number }) => void): void
  load(url: string, options: object): void; play(): void; pause(): void; seekTo(ms: number): void; setVolume(v: number): void
  getDuration(run: (ms: number) => void): void; getSounds(run: (sounds: unknown[]) => void): void
}
declare global {
  interface Window {
    bridge: PlayerBridge
    YT: { Player: new (element: HTMLElement, options: object) => YtPlayer }
    onYouTubeIframeAPIReady: () => void
    SC: { Widget: ((frame: HTMLIFrameElement) => ScWidget) & { Events: Record<'READY' | 'PLAY' | 'PAUSE' | 'FINISH' | 'ERROR' | 'PLAY_PROGRESS', string> } }
  }
}

const { bridge } = window
let volume = 1
let tempo = 1
/** Eigene Dateien aendern mit dem Tempo auch die Tonhoehe, bei YouTube macht das die Oberflaeche */
let linked = false
/** Sekunden, in denen jeder Titel am Ende fuer sich ausklingt */
let tail = 0
/** Einschlaf-Timer: zum Schluss wird alles langsam leiser */
let sleep: { at: number; fade: number } | undefined
let dim = 1

const script = (src: string): Promise<void> =>
  new Promise((done, stop) => {
    const el = document.createElement('script')
    el.src = src
    el.onload = () => done()
    el.onerror = () => {
      el.remove()
      stop(new Error(src))
    }
    document.head.append(el)
  })
/** Merkt sich nur Erfolge, damit nach einem Netzausfall ein neuer Versuch moeglich ist */
const once = <T>(make: () => Promise<T>): (() => Promise<T>) => {
  let value: Promise<T> | undefined
  return () => (value ??= make().catch((error) => {
    value = undefined
    throw error
  }))
}

// ---- Windows-Mediensteuerung ----
// Der YouTube-Rahmen wuerde sonst seine eigene Steuerung ohne Vor und Zurueck anmelden.
// Chromium nimmt die Angaben des obersten Rahmens, der selbst Ton hat, also laeuft hier Stille mit.
const silence = new Audio(URL.createObjectURL(new Blob([wav(20)], { type: 'audio/wav' })))
silence.loop = true
function wav(seconds: number): ArrayBuffer {
  const rate = 8000
  const buffer = new ArrayBuffer(44 + rate * seconds)
  const view = new DataView(buffer)
  const put = (at: number, s: string): void => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  put(0, 'RIFF'); view.setUint32(4, 36 + rate * seconds, true); put(8, 'WAVEfmt '); view.setUint32(16, 16, true)
  view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true); view.setUint32(28, rate, true)
  view.setUint16(32, 1, true); view.setUint16(34, 8, true); put(36, 'data'); view.setUint32(40, rate * seconds, true)
  new Uint8Array(buffer, 44).fill(128)
  return buffer
}
const media = navigator.mediaSession
media.setActionHandler('play', () => bridge.emit({ type: 'media', action: 'play' }))
media.setActionHandler('pause', () => bridge.emit({ type: 'media', action: 'pause' }))
media.setActionHandler('nexttrack', () => bridge.emit({ type: 'media', action: 'next' }))
media.setActionHandler('previoustrack', () => bridge.emit({ type: 'media', action: 'previous' }))
media.setActionHandler('seekto', (d) => d.seekTime !== undefined && bridge.emit({ type: 'media-seek', time: d.seekTime }))

// ---- YouTube ----
const ytApi = once(async () => {
  // Reste eines gescheiterten Versuchs, sonst meldet sich das Skript nicht noch einmal
  Reflect.deleteProperty(window, 'YT')
  const api = new Promise<void>((done) => (window.onYouTubeIframeAPIReady = done))
  await script('https://www.youtube.com/iframe_api')
  await inTime(api)
})
const inTime = <T>(wait: Promise<T>): Promise<T> => Promise.race([wait, new Promise<never>((_done, stop) => setTimeout(() => stop(new Error('YouTube antwortet nicht')), 11000))])

// ---- SoundCloud ----
const widgetUrl = (url: string): string => `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&auto_play=false&show_artwork=false`
const scApi = once(() => script('https://w.soundcloud.com/player/api.js'))
const frame = (url: string): HTMLIFrameElement => {
  const el = document.createElement('iframe')
  el.allow = 'autoplay'
  el.width = '480'
  el.height = '166'
  el.src = widgetUrl(url)
  document.querySelector('#soundcloud')!.append(el)
  return el
}
bridge.onSounds(async (id, url) => {
  let el: HTMLIFrameElement | undefined
  try {
    await scApi()
    el = frame(url)
    const widget = window.SC.Widget(el)
    const sounds = await new Promise<unknown[]>((done, stop) => {
      setTimeout(() => stop(new Error('Zeit')), 14000)
      widget.bind(window.SC.Widget.Events.READY, () => widget.getSounds(done))
    })
    bridge.sounds(id, JSON.parse(JSON.stringify(sounds)))
  } catch {
    bridge.sounds(id, [])
  } finally {
    el?.remove()
  }
})

// ---- Zwei Decks wie am Mischpult: vorn laeuft der aktuelle Titel, hinten klingt der alte aus ----
type Load = Extract<PlayerCommand, { type: 'load' }>
class Deck {
  key = 0
  active: Backend | undefined
  owner: 'youtube' | 'soundcloud' | 'file' | undefined
  paused = false
  /** Hat der geladene Titel schon Ton? Vorher koennen noch Meldungen des alten Videos kommen. */
  started = false
  /** Alter Titel, der weiterspielt, bis der neue zu hoeren ist */
  hold = false
  /** Startstelle; ein Sprung waehrend des Ladens wuerde sonst verworfen */
  private early = 0
  private jump: number | undefined
  private guard: ReturnType<typeof setTimeout> | undefined
  /** Blende beim ersten Ton, in Sekunden */
  private enter = 0
  private gain = 1
  /** Ausgleich zwischen lauten und leisen Titeln */
  trim = 1
  private sent = -1
  private fade: { from: number; to: number; at: number; seconds: number } | undefined

  private get front(): boolean {
    return front === this
  }

  // ---- Lautstaerke ----
  /** Restliche Spielzeit in echten Sekunden */
  get left(): number {
    if (!this.active) return 0
    const { time, duration } = this.active.time()
    return duration > 0 ? (duration - time) / this.pace : Infinity
  }
  private get pace(): number {
    return this.owner === 'soundcloud' ? 1 : tempo
  }
  private get level(): number {
    return Math.min(1, volume * dim * this.trim * this.gain * (tail > 0 && this.started ? this.ending() : 1))
  }
  private ending(): number {
    const { time, duration } = this.active!.time()
    return tailGain(tail, (duration - time) / this.pace, duration / this.pace)
  }
  fadeTo(to: number, seconds: number): void {
    if (seconds > 0.05) this.fade = { from: this.gain, to, at: performance.now(), seconds }
    else if (to === 0) this.stop()
    else {
      this.fade = undefined
      this.gain = to
    }
    this.mix()
  }
  mix(): void {
    if (!this.active) return
    if (this.fade) {
      const { from, to, at, seconds } = this.fade
      const p = Math.min(1, (performance.now() - at) / 1000 / seconds)
      this.gain = ramp(from, to, p)
      if (p === 1) {
        this.fade = undefined
        if (to === 0) return this.stop()
      }
    }
    const level = this.level
    if (Math.abs(level - this.sent) > 0.01 * volume || (level !== this.sent && !this.fade)) this.active.volume((this.sent = level))
  }

  // ---- Meldungen ----
  private state(value: PlayState): void {
    if (!this.front) return
    bridge.emit({ type: 'state', key: this.key, state: value })
    media.playbackState = value === 'playing' ? 'playing' : value === 'paused' ? 'paused' : 'none'
  }
  private begin(): void {
    if (!this.started) {
      this.started = true
      if (this.jump !== undefined) this.active?.seek(this.jump)
      this.jump = undefined
      // Endet der alte Titel frueher als gedacht, wird auch die Blende kuerzer
      const seconds = back.hold ? Math.min(this.enter, back.left) : this.enter
      if (this.enter > 0) this.fadeTo(1, seconds)
      if (back.hold) back.fadeTo(0, seconds)
      back.hold = false
      if (two && this.owner === 'youtube') void back.youtube().catch(() => {})
    }
    clearTimeout(this.guard)
  }
  private fail(code: ErrorCode): void {
    clearTimeout(this.guard)
    if (this.front) bridge.emit({ type: 'error', key: this.key, code })
    else this.stop()
  }
  private ended(): void {
    if (this.front) bridge.emit({ type: 'ended', key: this.key })
    else this.stop()
  }
  /** Kommt 12 Sekunden lang kein Ton, gilt der Titel als nicht erreichbar */
  private watch(stalled = false): void {
    clearTimeout(this.guard)
    if ((stalled || !this.started) && !this.paused) this.guard = setTimeout(() => this.fail('offline'), 12000)
  }
  tick(): void {
    if (!this.active || !this.started) return
    const { time, duration } = this.active.time()
    bridge.emit({ type: 'time', key: this.key, time, duration })
    if (duration > 0) media.setPositionState({ duration, position: Math.min(time, duration), playbackRate: this.pace })
  }

  // ---- Quellen ----
  readonly youtube = once(async (): Promise<Backend & { load(id: string, at: number): void }> => {
    await ytApi()
    const place = document.createElement('div')
    document.body.append(place)
    const mine = (): boolean => this.owner === 'youtube'
    const opened = new Promise<YtPlayer>((done) => {
      const p: YtPlayer = new window.YT.Player(place, {
        width: 480, height: 270, playerVars: { autoplay: 1, controls: 0, playsinline: 1, rel: 0, origin: location.origin },
        events: {
          onReady: () => done(p),
          onError: () => mine() && this.fail('unplayable'),
          onStateChange: ({ data }: { data: number }) => {
            if (!mine()) return
            if (data === 0) this.started && this.ended()
            else if (data === 1) {
              this.begin()
              if (player.getPlaybackRate() !== tempo) player.setPlaybackRate(tempo)
              if (this.paused) player.pauseVideo()
              else this.state('playing')
            } else if (data === 5) this.state('paused')
            else if (data === 2 && (this.paused || player.getCurrentTime() > 0)) this.state('paused')
            else if (data === 3) {
              // Auch mitten im Song kann der Nachschub ausbleiben
              this.watch(true)
              this.state('loading')
            }
          },
        },
      })
    })
    const player = await inTime(opened)
    return {
      load: (videoId, startSeconds) => {
        player.unMute()
        if (this.paused) player.cueVideoById({ videoId, startSeconds })
        else player.loadVideoById({ videoId, startSeconds })
      },
      play: () => player.playVideo(), pause: () => player.pauseVideo(), stop: () => player.stopVideo(),
      seek: (t) => player.seekTo(t, true), volume: (v) => player.setVolume(v * 100), rate: () => player.setPlaybackRate(tempo),
      time: () => ({ time: player.getCurrentTime() || 0, duration: player.getDuration() || 0 }),
    }
  })

  private async soundcloud(url: string): Promise<Backend> {
    const mine = this.key
    await scApi()
    const el = frame(url)
    const widget = window.SC.Widget(el)
    const E = window.SC.Widget.Events
    let position = this.early
    let duration = 0
    const live = (): boolean => this.owner === 'soundcloud' && this.key === mine && el.isConnected
    widget.bind(E.READY, () => {
      if (!live()) return
      widget.setVolume(this.level * 100)
      widget.getDuration((ms) => (duration = ms / 1000))
      if (this.paused) this.state('paused')
      else widget.play()
    })
    widget.bind(E.PLAY, () => {
      if (!live()) return
      if (this.paused) return widget.pause()
      if (!this.started && position > 0) widget.seekTo(position * 1000)
      this.begin()
      this.state('playing')
    })
    widget.bind(E.PAUSE, () => live() && this.state('paused'))
    widget.bind(E.FINISH, () => live() && this.ended())
    widget.bind(E.ERROR, () => live() && this.fail('unplayable'))
    widget.bind(E.PLAY_PROGRESS, (d) => (position = d.currentPosition / 1000))
    return {
      play: () => widget.play(), pause: () => widget.pause(), stop: () => el.remove(),
      seek: (t) => { position = t; widget.seekTo(t * 1000) }, volume: (v) => widget.setVolume(v * 100), time: () => ({ time: position, duration }),
    }
  }

  private readonly audio = new Audio()
  private readonly file: Backend = {
    play: () => void this.audio.play().catch(() => {}), pause: () => this.audio.pause(),
    stop: () => { this.audio.pause(); this.audio.removeAttribute('src'); this.audio.load() },
    seek: (t) => (this.audio.currentTime = t), volume: (v) => (this.audio.volume = v),
    rate: () => {
      this.audio.preservesPitch = !linked
      this.audio.defaultPlaybackRate = this.audio.playbackRate = tempo
    },
    time: () => ({ time: this.audio.currentTime, duration: Number.isFinite(this.audio.duration) ? this.audio.duration : 0 }),
  }

  constructor() {
    const { audio } = this
    const own = (run: () => void) => () => this.owner === 'file' && run()
    audio.onplaying = own(() => {
      this.begin()
      this.state('playing')
    })
    audio.onpause = own(() => !audio.ended && this.state('paused'))
    audio.onwaiting = own(() => this.state('loading'))
    audio.onended = own(() => this.ended())
    audio.onerror = own(() => audio.getAttribute('src') && this.fail('bad-file'))
  }

  // ---- Befehle ----
  async load(command: Load): Promise<void> {
    const mine = command.key
    this.stop()
    ;({ key: this.key, paused: this.paused, at: this.early, fade: this.enter, level: this.trim } = command)
    volume = command.volume
    this.gain = this.enter > 0 ? 0 : 1
    this.owner = command.source.kind
    const { title, artist, album, cover } = command.meta
    media.metadata = new MediaMetadata({ title, artist, album, artwork: cover ? [{ src: cover, sizes: '720x720' }] : [] })
    if (command.source.kind !== 'file' && !navigator.onLine) return this.fail('offline')
    if (!this.paused) void silence.play().catch(() => {})
    this.watch()
    const stale = (): boolean => this.key !== mine || this.owner !== command.source.kind
    try {
      if (command.source.kind === 'youtube') {
        const tube = await this.youtube()
        if (stale()) return
        this.active = tube
        this.mix()
        tube.load(command.source.id, this.early)
      } else if (command.source.kind === 'soundcloud') {
        const cloud = await this.soundcloud(command.source.url)
        if (stale()) return cloud.stop()
        this.active = cloud
      } else {
        this.active = this.file
        this.file.rate!()
        this.mix()
        this.audio.src = command.source.url
        this.audio.currentTime = this.early
        if (this.paused) this.state('paused')
        else await this.audio.play().catch(() => {})
      }
    } catch {
      if (this.key === mine) this.fail('offline')
    }
  }
  stop(): void {
    clearTimeout(this.guard)
    const old = this.active
    this.owner = this.active = this.fade = this.jump = undefined
    this.started = this.hold = false
    this.sent = -1
    old?.stop()
  }
  play(): void {
    this.paused = false
    this.active?.play()
    this.watch()
  }
  pause(): void {
    this.paused = true
    clearTimeout(this.guard)
    // Nach der Pause geht es ohne Blende weiter
    this.enter = 0
    this.fadeTo(1, 0)
    this.active?.pause()
    if (this.active) this.state('paused')
  }
  seek(time: number): void {
    this.early = time
    if (this.active && this.started) this.active.seek(time)
    else if (this.active) this.jump = time
  }
}
let two = false
let front = new Deck()
let back = new Deck()

function leave({ out, hold }: { out: number; hold: boolean }): void {
  // Wer noch gar nicht zu hoeren war, wird einfach ersetzt. Der Titel davor blendet dann weiter aus.
  if (front.started && !front.paused && (hold || out > 0)) {
    back.stop()
    ;[front, back] = [back, front]
    back.hold = hold
  } else front.stop()
  if (!hold) back.fadeTo(0, out)
}

function doze(): void {
  if (!sleep) return
  const left = sleep.at - performance.now()
  // Quadratisch faellt es dem Ohr gleichmaessiger vor
  dim = Math.min(1, Math.max(0, left / sleep.fade)) ** 2
  if (left > 0) return
  sleep = undefined
  bridge.emit({ type: 'sleep' })
}

bridge.onCommand((command) => {
  // Erst mit dem naechsten Abspielen wieder laut, sonst knackt es beim Ausschalten
  if (!sleep && (command.type === 'load' || command.type === 'play')) dim = 1
  switch (command.type) {
    case 'leave': leave(command); break
    case 'load': void front.load(command); break
    case 'play': front.play(); void silence.play().catch(() => {}); break
    case 'pause': back.stop(); front.pause(); silence.pause(); break
    case 'stop': back.stop(); front.stop(); silence.pause(); media.playbackState = 'none'; break
    case 'seek': front.seek(command.time); break
    // shortcut: waehrend einer Blende gelten Tempo und Tonhoehe fuer beide Titel, trennen erst mit einer Klangkette je Deck
    case 'rate': ({ rate: tempo, linked } = command); front.active?.rate?.(); back.active?.rate?.(); break
    case 'volume': volume = command.volume; front.mix(); back.mix(); break
    case 'blend': ({ tail, two } = command); break
    case 'level': for (const deck of [front, back]) if (deck.key === command.key) deck.trim = command.level; break
    case 'sleep': dim = 1; sleep = command.seconds > 0 ? { at: performance.now() + command.seconds * 1000, fade: Math.min(60, command.seconds / 3) * 1000 } : undefined; break
  }
})
setInterval(() => front.tick(), 250)
setInterval(() => { doze(); front.mix(); back.mix() }, 40)

bridge.ready()
