import type { Source } from './types'

/** YouTube brings loud songs here by itself, the rest follows */
const TARGET = -14
/** Until something has been measured. SoundCloud and files are usually mastered louder. */
const GUESS: Record<Source, number> = { youtube: -14, spotify: -14, soundcloud: -11, local: -11 }
/** The estimate weighs as much as this many measurements, so a quiet intro does not get pulled up */
const TRUST = 25
export const BLOCK = 0.4
/** A track counts as measured after 40 seconds */
export const ENOUGH = 100

const toLufs = (power: number): number => -0.691 + 10 * Math.log10(power)
const toPower = (lufs: number): number => 10 ** ((lufs + 0.691) / 10)
const SILENT = toPower(-70)

/** Loudness after ITU-R BS.1770: silence and very quiet parts do not count. Takes filtered power per block. */
export class Loudness {
  private readonly blocks: number[] = []
  add(power: number): void {
    if (power > SILENT) this.blocks.push(power)
  }
  get count(): number {
    return this.blocks.length
  }
  value(): number {
    const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / list.length
    const gate = mean(this.blocks) / 10
    return toLufs(mean(this.blocks.filter((b) => b >= gate)))
  }
  estimate(source: Source): number {
    if (this.count === 0) return GUESS[source]
    return (TRUST * GUESS[source] + this.count * this.value()) / (TRUST + this.count)
  }
}
export const guess = (source: Source): number => GUESS[source]
/** Quieter goes far, louder only a little: a whisper should not turn into a rock concert */
export const levelFor = (lufs: number): number => 10 ** (Math.min(6, Math.max(-12, TARGET - lufs)) / 20)
