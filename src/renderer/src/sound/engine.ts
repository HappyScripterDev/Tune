import { shiftDelay } from '@shared/pitch'
import { BANDS, response, shapes, shiftFor } from '@shared/sound'
import type { Output, Sound, Source } from '@shared/types'
import { current } from '@shared/queue'
import { texts } from '../i18n'
import { useLibrary } from '../state/library'
import { usePlayer } from '../state/player'
import { useUi } from '../state/ui'
import { measured, needsMeter } from './level'
import shifterUrl from './shifter.worklet.ts?worker&url'

/** `listen`: only listening, for the light. `shape`: the original is muted, the processed sound comes from here. */
type Mode = 'off' | 'listen' | 'shape'

let ctx: AudioContext | undefined
let nodes: Awaited<ReturnType<typeof build>> | undefined
let stream: MediaStream | undefined
let input: MediaStreamAudioSourceNode | undefined
let mode: Mode = 'off'
let wanted: Mode = 'off'
let busy = false
let broken = 0

/** Device the sound comes out of, empty means the one the system uses */
let sink = ''

/** Everything you can hear Tune on. The names come from the system. */
export const outputs = async (): Promise<Output[]> =>
  (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput' && d.label && d.deviceId !== 'default' && d.deviceId !== 'communications')
    .map((d) => ({ id: d.deviceId, label: d.label.replace(/ \([0-9a-f]{4}:[0-9a-f]{4}\)$/i, '') }))
export const findOutput = (list: Output[], want: Output | null): Output | undefined => want ? (list.find((d) => d.id === want.id) ?? list.find((d) => d.label === want.label)) : undefined

async function route(): Promise<void> {
  if (!ctx) return
  // Missing in TypeScript's own list
  const at = ctx as AudioContext & { sinkId: string; setSinkId(id: string): Promise<void> }
  if (at.sinkId !== sink) await at.setSinkId(sink)
}

/** Reverb of a large room: noise that fades and gets duller on the way */
function room(at: AudioContext): AudioBuffer {
  const seconds = 3.2
  const buffer = at.createBuffer(2, at.sampleRate * seconds, at.sampleRate)
  const wait = at.sampleRate * 0.018
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c)
    let low = 0
    for (let i = wait | 0; i < data.length; i++) {
      const t = (i - wait) / at.sampleRate
      low += (Math.random() * 2 - 1 - low) * Math.max(0.06, 0.75 * Math.exp(-t * 1.5))
      data[i] = low * Math.exp(-t * 2.3)
    }
  }
  return buffer
}

async function build(at: AudioContext) {
  await at.audioWorklet.addModule(shifterUrl)
  const shifter = new AudioWorkletNode(at, 'shifter', { outputChannelCount: [2] })
  const before = at.createGain()
  const bands = BANDS.map((frequency, i) => new BiquadFilterNode(at, { frequency, Q: 1.1, type: i === 0 ? 'lowshelf' : i === BANDS.length - 1 ? 'highshelf' : 'peaking' }))
  const dry = at.createGain()
  const wet = new GainNode(at, { gain: 0 })
  const hall = new ConvolverNode(at, { buffer: room(at) })
  const limit = new DynamicsCompressorNode(at, { threshold: -1.5, knee: 0, ratio: 20, attack: 0.002, release: 0.12 })
  const ear = new AnalyserNode(at, { fftSize: 1024, smoothingTimeConstant: 0.5 })
  // Weighting after BS.1770, the level meter measures behind it. Its output stays silent.
  const weigh = new BiquadFilterNode(at, { type: 'highshelf', frequency: 1682, gain: 4 })
  const meter = new AudioWorkletNode(at, 'meter')
  meter.port.onmessage = ({ data }) => measured(data as number)
  weigh.connect(new BiquadFilterNode(at, { type: 'highpass', frequency: 38, Q: -6 })).connect(meter).connect(limit)
  const chain: AudioNode[] = [shifter, before, ...bands]
  chain.reduce((a, b) => a.connect(b))
  const last = bands.at(-1)!
  last.connect(dry).connect(limit)
  last.connect(hall).connect(wet).connect(limit)
  limit.connect(at.destination)
  return { shifter, before, bands, dry, wet, ear, weigh }
}

function apply(sound: Sound, source: Source): void {
  if (!nodes || !ctx) return
  const at = ctx.currentTime
  const to = (param: AudioParam, value: number): void => void param.setTargetAtTime(value, at, 0.03)
  const gains = sound.eq ? sound.gains : BANDS.map(() => 0)
  nodes.shifter.parameters.get('pitch')!.value = shiftFor(sound, source)
  nodes.bands.forEach((band, i) => to(band.gain, gains[i]!))
  // Headroom for boosted bands, otherwise it clips
  to(nodes.before.gain, 10 ** ((-0.6 * Math.max(0, ...BANDS.map((f) => response(gains, f)))) / 20))
  const wet = sound.reverb ? sound.room : 0
  to(nodes.wet.gain, wet * 1.5)
  to(nodes.dry.gain, 1 - wet * 0.4)
}

function drop(): void {
  input?.disconnect()
  stream?.getTracks().forEach((t) => t.stop())
  input = stream = undefined
}

/** The main process calls this because Chromium only allows listening after an input.
 *  It only ever shares the app's own player. */
window.kulisseTap = async () => {
  const fresh = await navigator.mediaDevices.getDisplayMedia({ video: { width: 16, height: 16, frameRate: 1 }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
  fresh.getVideoTracks().forEach((t) => t.stop())
  ctx ??= new AudioContext({ latencyHint: 'balanced' })
  nodes ??= await build(ctx)
  await route()
  if (ctx.state === 'suspended') await ctx.resume()
  const old = { input, stream }
  stream = new MediaStream(fresh.getAudioTracks())
  input = ctx.createMediaStreamSource(stream)
  input.connect(nodes.ear)
  input.connect(nodes.weigh)
  if (wanted === 'shape') input.connect(nodes.shifter)
  old.input?.disconnect()
  old.stream?.getTracks().forEach((t) => t.stop())
  const mine = stream
  stream.getAudioTracks()[0]!.onended = () => {
    if (stream !== mine) return
    drop()
    mode = 'off'
    void settle()
  }
}

async function settle(): Promise<void> {
  if (busy) return
  busy = true
  try {
    while (mode !== wanted) {
      const next = wanted
      if (next === 'off') drop()
      else {
        const done = await window.kulisse.sound.tap(next === 'shape')
        if (!done.ok) throw new Error('Sound not reachable')
      }
      mode = next
      broken = 0
    }
  } catch (error) {
    console.error('Klang', error)
    drop()
    mode = 'off'
    if (wanted === 'shape' && broken === 0) useUi.getState().say(texts().soundFailed)
    // shortcut: after three failed attempts it rests until the next change
    if (++broken < 3) setTimeout(() => void settle(), 1500)
  } finally {
    busy = false
  }
}

export function initSound(): void {
  let sent = ''
  let sentBlend = ''
  // After a restart there already is a track, but the player has no sound to listen to yet
  let started = false
  const update = (): void => {
    const { sound, blend, reduceMotion } = useLibrary.getState().settings
    const track = current(usePlayer.getState().queue)?.track
    const rate = JSON.stringify([sound.tempo, sound.linked])
    if (rate !== sent) {
      sent = rate
      window.kulisse.player.command({ type: 'rate', rate: sound.tempo, linked: sound.linked })
    }
    const blending = JSON.stringify(blend)
    if (blending !== sentBlend) {
      sentBlend = blending
      window.kulisse.player.command({ type: 'blend', tail: blend.mode === 'fade' ? blend.seconds : 0, two: blend.mode !== 'off' })
    }
    // YouTube and SoundCloud play in their own frames, which only know the system's device. For another one the sound takes the way through here.
    const shape = !!track && (sink !== '' || shapes(sound, track.source))
    const next: Mode = !started ? 'off' : shape ? 'shape' : track && ((!reduceMotion && useUi.getState().visible) || needsMeter(track)) ? 'listen' : 'off'
    if (track) apply(sound, track.source)
    if (next === wanted) return
    wanted = next
    broken = 0
    void settle().then(() => track && apply(useLibrary.getState().settings.sound, track.source))
  }
  /** A device that was unplugged falls back to the system's and returns by itself */
  const plug = async (): Promise<void> => {
    const found = findOutput(await outputs(), useLibrary.getState().settings.output)?.id ?? ''
    if (found === sink) return
    sink = found
    await route().catch((error) => {
      console.error('Klang', error)
      sink = ''
      useUi.getState().say(texts().outputFailed)
      return route().catch(() => {})
    })
    update()
  }
  update()
  void plug()
  navigator.mediaDevices.addEventListener('devicechange', () => void plug())
  useLibrary.subscribe((s, old) => {
    if (s.settings !== old.settings || s.levels !== old.levels) update()
    if (s.settings.output !== old.settings.output) void plug()
  })
  usePlayer.subscribe((s, old) => {
    const begins = !started && (s.state === 'loading' || s.state === 'playing')
    started ||= begins
    if (begins || s.queue !== old.queue) update()
  })
  useUi.subscribe((s, old) => s.visible !== old.visible && update())
}

/** Processed sound arrives this much later, in seconds. The lyrics follow it. */
export function soundDelay(): number {
  if (mode !== 'shape' || !ctx || !nodes) return 0
  const pitch = nodes.shifter.parameters.get('pitch')!.value
  return 0.03 + (ctx.outputLatency || 0.03) + (Math.abs(pitch) > 0.01 ? shiftDelay(2 ** (pitch / 12)) : 0)
}

const bins = new Uint8Array(512)
let peak = 40
/** Strength of the bass from 0 to 1, independent of the volume */
export function bass(): number {
  if (!nodes || mode === 'off') return 0
  nodes.ear.getByteFrequencyData(bins)
  const now = (bins[1]! + bins[2]! + bins[3]!) / 3
  peak = Math.max(now, peak * 0.9985, 40)
  return Math.max(0, (now / peak - 0.55) / 0.45)
}
