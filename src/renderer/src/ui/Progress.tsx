import { type CSSProperties, useState } from 'react'
import { clock } from '../format'
import { useT } from '../i18n'
import { usePlayer } from '../state/player'

/** Leiste mit Zeiten. Beim Ziehen springt die Musik erst beim Loslassen. */
export function Progress({ className = '', rest = false }: { className?: string; rest?: boolean }) {
  const t = useT()
  const time = usePlayer((s) => Math.floor(s.time * 4) / 4)
  const duration = usePlayer((s) => s.duration)
  const seek = usePlayer((s) => s.seek)
  const [drag, setDrag] = useState<number>()
  const now = drag ?? time
  const done = (): void => {
    if (drag !== undefined) seek(drag)
    setDrag(undefined)
  }
  return (
    <div className={`num flex items-center gap-3 text-tiny text-ink-2 ${className}`}>
      <span className="w-[4.6em] text-right">{clock(now)}</span>
      <input
        type="range" className="slider min-w-0 flex-1" min={0} max={duration || 1} step={0.5} value={Math.min(now, duration || 1)} disabled={!duration}
        aria-label={t.position} aria-valuetext={`${clock(now)} / ${clock(duration)}`} style={{ '--at': `${duration ? (now / duration) * 100 : 0}%` } as CSSProperties}
        onChange={(e) => setDrag(Number(e.target.value))} onPointerUp={done} onKeyUp={done} onBlur={done}
      />
      <span className="w-[4.6em]">{rest && duration ? `-${clock(duration - now)}` : clock(duration)}</span>
    </div>
  )
}
