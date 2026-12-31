import type { Source } from './types'

/** Dorthin bringt YouTube laute Lieder von sich aus, der Rest zieht nach */
const TARGET = -14
/** Solange nichts gemessen ist. SoundCloud und Dateien sind meist lauter gemastert. */
const GUESS: Record<Source, number> = { youtube: -14, spotify: -14, soundcloud: -11, local: -11 }
/** So viele Messungen wiegt die Schaetzung, damit ein leises Intro nicht hochgezogen wird */
const TRUST = 25
export const BLOCK = 0.4
/** Ab 40 Sekunden gilt ein Titel als gemessen */
export const ENOUGH = 100

const toLufs = (power: number): number => -0.691 + 10 * Math.log10(power)
const toPower = (lufs: number): number => 10 ** ((lufs + 0.691) / 10)
const SILENT = toPower(-70)

/** Lautheit nach ITU-R BS.1770: Stille und sehr leise Stellen zaehlen nicht mit. Bekommt gefilterte Leistungen je Block. */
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
/** Leiser geht viel, lauter nur etwas: ein Fluestern soll kein Rockkonzert werden */
export const levelFor = (lufs: number): number => 10 ** (Math.min(6, Math.max(-12, TARGET - lufs)) / 20)
