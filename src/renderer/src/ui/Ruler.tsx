import { Minus, Plus } from 'lucide-react'
import { useRef } from 'react'
import { useT } from '../i18n'

interface Props { label: string; value: number; min: number; max: number; step: number; neutral: number; format(v: number): string; onChange(v: number): void; disabled?: boolean }

const GAP = 9

/** Einstellrad: die Skala wandert unter einem festen Zeiger. Ziehen, Mausrad, Pfeiltasten, Doppelklick setzt zurueck. */
export function Ruler({ label, value, min, max, step, neutral, format, onChange, disabled }: Props) {
  const t = useT()
  const drag = useRef<{ x: number; from: number } | undefined>(undefined)
  const set = (v: number): void => {
    const next = Math.min(max, Math.max(min, Math.round(v / step) * step))
    if (!disabled && next !== value) onChange(next)
  }
  const keys: Record<string, number> = { ArrowRight: value + step, ArrowUp: value + step, ArrowLeft: value - step, ArrowDown: value - step, PageUp: value + step * 5, PageDown: value - step * 5, Home: min, End: max }
  return (
    <div className={disabled ? 'opacity-40' : ''}>
      <div role="slider" tabIndex={disabled ? -1 : 0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={Number(value.toFixed(3))} aria-valuetext={format(value)} aria-disabled={disabled}
        className="ruler relative h-9 touch-none" style={{ '--shift': `${(-value / step) * GAP}px`, '--gap': `${GAP}px` } as React.CSSProperties}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, from: value } }}
        onPointerMove={(e) => drag.current && set(drag.current.from - ((e.clientX - drag.current.x) / GAP) * step)}
        onPointerUp={() => (drag.current = undefined)} onPointerCancel={() => (drag.current = undefined)}
        onDoubleClick={() => set(neutral)} onWheel={(e) => set(value - Math.sign(e.deltaY) * step)}
        onKeyDown={(e) => {
          const next = keys[e.key]
          if (next === undefined) return
          e.preventDefault()
          e.stopPropagation()
          set(next)
        }}>
        <span aria-hidden className="ruler-scale absolute inset-0" />
        <span aria-hidden className="absolute top-0 left-1/2 h-full w-[3px] -translate-x-1/2 rounded-full bg-ink" />
      </div>
      <div className="mt-2 flex items-center justify-between">
        <button type="button" className="knob press" aria-label={`${label}: ${t.less}`} disabled={disabled || value <= min + 1e-6} onClick={() => set(value - step)}><Minus /></button>
        <button type="button" className="num press rounded-full px-3 py-1 text-small text-ink" title={t.reset} aria-label={`${label}: ${format(value)}. ${t.reset}`} disabled={disabled} onClick={() => set(neutral)}>{format(value)}</button>
        <button type="button" className="knob press" aria-label={`${label}: ${t.more2}`} disabled={disabled || value >= max - 1e-6} onClick={() => set(value + step)}><Plus /></button>
      </div>
    </div>
  )
}
