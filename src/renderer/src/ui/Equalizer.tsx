import { BANDS, GAIN, PRESETS, type Preset } from '@shared/sound'
import { useMemo } from 'react'
import { useT } from '../i18n'

const W = 400
const H = 150
const x = (i: number): number => ((i + 0.5) / BANDS.length) * W
const y = (db: number): number => H / 2 - (db / GAIN) * (H / 2 - 12)
const name = (f: number): string => (f >= 1000 ? `${f / 1000}k` : String(f))

/** Kurve zum Anfassen: jeder Punkt ist ein Band */
export function Equalizer({ gains, on, onChange }: { gains: number[]; on: boolean; onChange(gains: number[]): void }) {
  const t = useT()
  const line = useMemo(() => Array.from({ length: 101 }, (_, i) => {
    const at = Math.min(BANDS.length - 1, Math.max(0, (i / 100) * BANDS.length - 0.5))
    const left = Math.floor(at)
    const from = gains[left]!
    const soft = 0.5 - 0.5 * Math.cos((at - left) * Math.PI)
    return `${((i / 100) * W).toFixed(1)},${y(from + ((gains[left + 1] ?? from) - from) * soft).toFixed(1)}`
  }).join(' '), [gains])
  const active = (Object.keys(PRESETS) as Preset[]).find((p) => PRESETS[p].every((g, i) => g === gains[i]))
  return (
    <div className={`transition-opacity duration-200 ${on ? '' : 'opacity-55'}`}>
      <div className="relative" style={{ aspectRatio: `${W} / ${H}` }}>
        <svg aria-hidden viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full overflow-visible">
          <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="var(--color-line)" />
          <polygon points={`0,${H / 2} ${line} ${W},${H / 2}`} fill="var(--color-ink)" opacity="0.12" />
          <polyline points={line} fill="none" stroke="var(--color-ink)" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
        {BANDS.map((f, i) => (
          <label key={f} className="absolute inset-y-0" style={{ left: `${(i / BANDS.length) * 100}%`, width: `${100 / BANDS.length}%` }}>
            <input type="range" className="band absolute inset-0 size-full" min={-GAIN} max={GAIN} step={0.5} value={gains[i]} aria-label={`${name(f)} Hz`} aria-valuetext={`${gains[i]} dB`}
              onChange={(e) => onChange(gains.with(i, Number(e.target.value)))} onDoubleClick={() => onChange(gains.with(i, 0))} />
            <span aria-hidden className="band-dot" style={{ top: `${(y(gains[i]!) / H) * 100}%` }} />
          </label>
        ))}
      </div>
      <div aria-hidden className="num mt-1 flex text-tiny text-ink-2">{BANDS.map((f) => <span key={f} className="flex-1 text-center">{name(f)}</span>)}</div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(Object.keys(PRESETS) as Preset[]).map((p) => <button key={p} type="button" aria-pressed={active === p} className="chip press" onClick={() => onChange(PRESETS[p])}>{t.presets[p]}</button>)}
      </div>
    </div>
  )
}
