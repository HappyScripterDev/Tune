import { shiftDelay } from '@shared/pitch'
import { BANDS, response, shapes, shiftFor } from '@shared/sound'
import type { Sound, Source } from '@shared/types'
import { current } from '@shared/queue'
import { texts } from '../i18n'
import { useLibrary } from '../state/library'
import { usePlayer } from '../state/player'
import { useUi } from '../state/ui'
import { measured, needsMeter } from './level'
import shifterUrl from './shifter.worklet.ts?worker&url'

/** `listen`: nur mithoeren, fuer das Licht. `shape`: Original stumm, der bearbeitete Ton kommt von hier. */
type Mode = 'off' | 'listen' | 'shape'

let ctx: AudioContext | undefined
let nodes: Awaited<ReturnType<typeof build>> | undefined
let stream: MediaStream | undefined
let input: MediaStreamAudioSourceNode | undefined
let mode: Mode = 'off'
let wanted: Mode = 'off'
let busy = false
let broken = 0

/** Nachhall eines grossen Raums: Rauschen, das ausklingt und dabei dumpfer wird */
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
  // Bewertung nach BS.1770, dahinter misst der Pegelmesser. Sein Ausgang bleibt still.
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
  // Platz fuer angehobene Baender, sonst uebersteuert es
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

/** Der Hauptprozess ruft das auf, weil Chromium das Mithoeren nur nach einer Eingabe erlaubt.
 *  Er gibt dabei immer nur den eigenen Player frei. */
window.kulisseTap = async () => {
  const fresh = await navigator.mediaDevices.getDisplayMedia({ video: { width: 16, height: 16, frameRate: 1 }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
  fresh.getVideoTracks().forEach((t) => t.stop())
  ctx ??= new AudioContext({ latencyHint: 'balanced' })
  nodes ??= await build(ctx)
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
        if (!done.ok) throw new Error('Ton nicht erreichbar')
      }
      mode = next
      broken = 0
    }
  } catch (error) {
    console.error('Klang', error)
    drop()
    mode = 'off'
    if (wanted === 'shape' && broken === 0) useUi.getState().say(texts().soundFailed)
    // shortcut: nach drei Fehlversuchen ist bis zur naechsten Aenderung Ruhe
    if (++broken < 3) setTimeout(() => void settle(), 1500)
  } finally {
    busy = false
  }
}

export function initSound(): void {
  let sent = ''
  let sentBlend = ''
  // Nach dem Neustart steht schon ein Titel da, aber der Player hat noch keinen Ton zum Mithoeren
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
    const shape = !!track && shapes(sound, track.source)
    const next: Mode = !started ? 'off' : shape ? 'shape' : track && ((!reduceMotion && useUi.getState().visible) || needsMeter(track)) ? 'listen' : 'off'
    if (track) apply(sound, track.source)
    if (next === wanted) return
    wanted = next
    broken = 0
    void settle().then(() => track && apply(useLibrary.getState().settings.sound, track.source))
  }
  update()
  useLibrary.subscribe((s, old) => (s.settings !== old.settings || s.levels !== old.levels) && update())
  usePlayer.subscribe((s, old) => {
    const begins = !started && (s.state === 'loading' || s.state === 'playing')
    started ||= begins
    if (begins || s.queue !== old.queue) update()
  })
  useUi.subscribe((s, old) => s.visible !== old.visible && update())
}

/** So viel spaeter kommt bearbeiteter Ton an, in Sekunden. Die Lyrics richten sich danach. */
export function soundDelay(): number {
  if (mode !== 'shape' || !ctx || !nodes) return 0
  const pitch = nodes.shifter.parameters.get('pitch')!.value
  return 0.03 + (ctx.outputLatency || 0.03) + (Math.abs(pitch) > 0.01 ? shiftDelay(2 ** (pitch / 12)) : 0)
}

const bins = new Uint8Array(512)
let peak = 40
/** Staerke des Basses von 0 bis 1, unabhaengig von der Lautstaerke */
export function bass(): number {
  if (!nodes || mode === 'off') return 0
  nodes.ear.getByteFrequencyData(bins)
  const now = (bins[1]! + bins[2]! + bins[3]!) / 3
  peak = Math.max(now, peak * 0.9985, 40)
  return Math.max(0, (now / peak - 0.55) / 0.45)
}
