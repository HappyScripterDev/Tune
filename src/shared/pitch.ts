/** Mittlere Verzoegerung in Sekunden */
export const shiftDelay = (ratio: number): number => 0.045 + 0.034 * Math.max(0, ratio - 1)

/** Aendert die Tonhoehe ohne das Tempo (WSOLA): kurze Stuecke werden schneller oder langsamer gelesen
 *  und an der Stelle ueberblendet, an der die Wellen am besten zusammenpassen.
 *  shortcut: kein Tiefpass vor dem Hochsetzen, ab etwa +7 Halbtoenen koennen hoechste Hoehen spiegeln. */
export class PitchShifter {
  ratio = 1
  private readonly size = 1 << 15
  private readonly mask = this.size - 1
  private readonly rings: Float32Array[]
  private readonly mono = new Float32Array(this.size)
  private readonly half: number
  private readonly search: number
  private readonly fade: Float32Array
  private written = 0
  private step = 0
  private old = { start: 0, ratio: 1 }
  private now = { start: 0, ratio: 1 }

  constructor(rate: number, channels = 2) {
    this.rings = Array.from({ length: channels }, () => new Float32Array(this.size))
    this.half = Math.round(rate * 0.034)
    this.search = Math.round(rate * 0.011)
    this.fade = Float32Array.from({ length: this.half }, (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / this.half))
    this.written = this.size
    this.old.start = this.now.start = this.written - this.lag(1)
  }

  /** Abstand hinter dem Eingang: Lesen und Vergleichen duerfen nie auf Ton greifen, der noch nicht da ist */
  private lag(ratio: number): number {
    return Math.ceil(Math.max(ratio, 2 * ratio - 1) * this.half) + this.search * 2 + 8
  }

  process(input: Float32Array[], output: Float32Array[]): void {
    const length = output[0]!.length
    for (let i = 0; i < length; i++) {
      let sum = 0
      for (let c = 0; c < this.rings.length; c++) {
        const v = (input[c] ?? input[0])?.[i] ?? 0
        this.rings[c]![this.written & this.mask] = v
        sum += v
      }
      this.mono[this.written & this.mask] = sum
      this.written++
      if (this.step === this.half) this.next()
      const up = this.fade[this.step]!
      const a = this.old.start + (this.step + this.half) * this.old.ratio
      const b = this.now.start + this.step * this.now.ratio
      for (let c = 0; c < output.length; c++) {
        const ring = this.rings[c] ?? this.rings[0]!
        output[c]![i] = this.read(ring, a) * (1 - up) + this.read(ring, b) * up
      }
      this.step++
    }
  }

  private next(): void {
    this.step = 0
    this.old = this.now
    const ratio = this.ratio
    const ideal = this.written - this.lag(ratio) + this.search
    const from = this.old.start + this.half * this.old.ratio
    let best = ideal
    let top = -Infinity
    const rate = (start: number, every: number): void => {
      let cross = 0
      let power = 1e-9
      for (let j = 0; j < this.half; j += every) {
        const x = this.mono[(from + j * this.old.ratio) & this.mask]!
        const y = this.mono[(start + j * ratio) & this.mask]!
        cross += x * y
        power += y * y
      }
      const score = cross / Math.sqrt(power)
      if (score > top) [top, best] = [score, start]
    }
    for (let d = -this.search; d <= this.search; d += 4) rate(ideal + d, 7)
    const rough = best
    top = -Infinity
    for (let d = -3; d <= 3; d++) rate(rough + d, 5)
    this.now = { start: best, ratio }
  }

  /** Kubisch zwischen den Abtastwerten */
  private read(ring: Float32Array, at: number): number {
    const i = Math.floor(at)
    const t = at - i
    const a = ring[(i - 1) & this.mask]!
    const b = ring[i & this.mask]!
    const c = ring[(i + 1) & this.mask]!
    const d = ring[(i + 2) & this.mask]!
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  }
}
