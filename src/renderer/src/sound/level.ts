import { ENOUGH, guess, levelFor, Loudness } from '@shared/loudness'
import type { Fade, Track } from '@shared/types'
import { useLibrary } from '../state/library'
import { usePlayer } from '../state/player'

/** Hoechstens 0,4 dB je Messung, damit niemand die Nachregelung hoert */
const STEP = 10 ** (0.4 / 20)
let key = -1
let track: Track | undefined
let gain = 1
let from = 0
let meter = new Loudness()

/** Einmal gemessene Titel brauchen kein Mithoeren mehr */
export const needsMeter = (t: Track): boolean => {
  const { settings, levels } = useLibrary.getState()
  return settings.level && levels[t.id] === undefined
}
const start = (t: Track): number => {
  const { settings, levels } = useLibrary.getState()
  return settings.level ? levelFor(levels[t.id] ?? guess(t.source)) : 1
}

export function keepLevel(): void {
  if (track && meter.count >= ENOUGH) useLibrary.getState().learnLevel(track.id, meter.value())
  meter = new Loudness()
}

export function beginLevel(next: Track, nextKey: number, fade: Fade): number {
  keepLevel()
  ;[track, key, from] = [next, nextKey, fade.in + 1.5]
  return (gain = start(next))
}

/** Bekommt die gefilterte Leistung alle 0,4 Sekunden, gemessen hinter dem Lautstaerkeregler */
export function measured(power: number): void {
  if (!track || !needsMeter(track)) return
  const { state, time, duration, sleepAt } = usePlayer.getState()
  const { volume, blend } = useLibrary.getState().settings
  // In Blenden und beim Einschlafen stimmt der Pegel nicht
  if (state !== 'playing' || time < from || duration - time < blend.seconds + 1 || (sleepAt && sleepAt - Date.now() < 65000)) return
  const applied = Math.min(1, volume * gain)
  if (applied < 0.01) return
  meter.add(power / applied ** 2)
  const next = Math.min(gain * STEP, Math.max(gain / STEP, levelFor(meter.estimate(track.source))))
  if (Math.abs(next / gain - 1) > 0.01) send(next)
}
const send = (level: number): void => {
  gain = level
  window.kulisse.player.command({ type: 'level', key, level })
}

export function initLevel(): void {
  useLibrary.subscribe((s, old) => s.settings.level !== old.settings.level && track && send(start(track)))
}
