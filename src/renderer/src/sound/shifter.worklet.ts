import { BLOCK } from '@shared/loudness'
import { PitchShifter } from '@shared/pitch'

declare const sampleRate: number
declare class AudioWorkletProcessor { readonly port: MessagePort }
declare function registerProcessor(name: string, make: new () => AudioWorkletProcessor): void

registerProcessor('shifter', class extends AudioWorkletProcessor {
  private readonly shifter = new PitchShifter(sampleRate)
  static get parameterDescriptors() {
    return [{ name: 'pitch', defaultValue: 0, minValue: -12, maxValue: 12, automationRate: 'k-rate' }]
  }
  process(inputs: Float32Array[][], outputs: Float32Array[][], parameters: Record<string, Float32Array>): boolean {
    const input = inputs[0] ?? []
    const output = outputs[0]!
    const pitch = parameters.pitch![0]!
    this.shifter.ratio = 2 ** (pitch / 12)
    if (Math.abs(pitch) > 0.01) this.shifter.process(input, output)
    // Ohne Verschiebung unveraendert durchreichen
    else output.forEach((channel, c) => channel.set(input[c] ?? input[0] ?? new Float32Array(channel.length)))
    return true
  }
})

/** Schickt alle 0,4 Sekunden die mittlere Leistung aller Kanaele */
registerProcessor('meter', class extends AudioWorkletProcessor {
  private sum = 0
  private frames = 0
  process([input]: Float32Array[][]): boolean {
    if (!input?.length) return true
    for (const channel of input) for (const v of channel) this.sum += v * v
    this.frames += input[0]!.length
    if (this.frames >= sampleRate * BLOCK) {
      this.port.postMessage(this.sum / this.frames)
      this.sum = this.frames = 0
    }
    return true
  }
})
