import { activeIndex } from '@shared/lyrics'
import type { BarState, LyricLine } from '@shared/types'
import { Heart, Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { BarBridge } from '../../preload/bar'
import './bar.css'

declare global {
  interface Window { bar: BarBridge }
}
const { bar } = window
const words = {
  de: { open: 'Tune öffnen, ziehen verschiebt die Leiste', like: 'Gefällt mir', unlike: 'Gefällt mir nicht mehr', previous: 'Vorheriger Titel', next: 'Nächster Titel', play: 'Abspielen', pause: 'Pause' },
  en: { open: 'Open Tune, drag to move the bar', like: 'Like', unlike: 'Unlike', previous: 'Previous track', next: 'Next track', play: 'Play', pause: 'Pause' },
}
/** From this distance on it is a drag, not a click */
const SLOP = 4

function useDrag() {
  const moved = useRef(false)
  return {
    onPointerDown: ({ button, screenX, screenY, currentTarget, pointerId }: ReactPointerEvent) => {
      moved.current = false
      if (button !== 0) return
      let by: [number, number] = [0, 0]
      // On the window, not on the bar: with a quick pull the very first movement is already outside
      const listen = new AbortController()
      const step = (e: PointerEvent): void => {
        if (e.type !== 'pointercancel') by = [e.screenX - screenX, e.screenY - screenY]
        if (e.type === 'pointermove' && e.buttons & 1) {
          if (!moved.current && Math.hypot(...by) < SLOP) return
          if (!moved.current) currentTarget.setPointerCapture(pointerId)
          bar.move(...by, moved.current ? 'move' : 'start')
          moved.current = true
          return
        }
        listen.abort()
        if (moved.current) bar.move(...by, 'end')
      }
      for (const type of ['pointermove', 'pointerup', 'pointercancel'] as const) addEventListener(type, step, { signal: listen.signal })
    },
    // After a drag, letting go does not count as a click
    onClickCapture: (e: React.MouseEvent) => {
      if (moved.current) e.stopPropagation()
      moved.current = false
    },
  }
}

/** The bar keeps time by itself, the main window is minimised and runs slowly. */
function useLine(lines: LyricLine[] | null, state: BarState | undefined): number {
  const [line, setLine] = useState(-1)
  const at = useRef({ time: 0, now: 0 })
  useEffect(() => void (at.current = { time: state?.time ?? 0, now: performance.now() }), [state?.time, state?.playing])
  const { playing, rate } = state ?? { playing: false, rate: 1 }
  useEffect(() => {
    if (!lines) return
    const tick = (): void => setLine(activeIndex(lines, at.current.time + 0.1 + (playing ? ((performance.now() - at.current.now) / 1000) * rate : 0)))
    tick()
    const timer = setInterval(tick, 100)
    return () => clearInterval(timer)
  }, [lines, playing, rate])
  return line
}

function Bar() {
  const [state, setState] = useState<BarState>()
  const [lines, setLines] = useState<LyricLine[] | null>(null)
  const [{ open, top }, setOpen] = useState({ open: false, top: true })
  const drag = useDrag()
  const line = useLine(lines, state)
  useEffect(() => {
    bar.onState(setState)
    bar.onLyrics(setLines)
    bar.onOpen((open, top) => setOpen({ open, top }))
  }, [])
  if (!state) return null
  const t = words[state.language]
  return (
    <div className="pill" data-open={open} data-top={top} data-tall={!!lines} data-reduce={state.reduce} {...drag}>
      {state.cover && <img key={state.cover} src={state.cover} alt="" draggable={false} className="glow" />}
      <div className="row">
        <button type="button" className="song" title={t.open} aria-label={`${t.open}: ${state.title}`} onClick={() => bar.act('restore')}>
          {state.cover ? <img src={state.cover} alt="" draggable={false} className="cover" /> : <span className="cover" />}
          <span className="names"><b>{state.title}</b><span>{state.artist}</span></span>
        </button>
        <div className="keys">
          <button type="button" title={state.liked ? t.unlike : t.like} aria-label={state.liked ? t.unlike : t.like} aria-pressed={state.liked} onClick={() => bar.act('like')}><Heart size={19} fill={state.liked ? 'currentColor' : 'none'} /></button>
          <button type="button" title={t.previous} aria-label={t.previous} onClick={() => bar.act('previous')}><SkipBack size={19} fill="currentColor" /></button>
          <button type="button" className="main" title={state.playing ? t.pause : t.play} aria-label={state.playing ? t.pause : t.play} onClick={() => bar.act('toggle')}>{state.playing ? <Pause size={17} fill="currentColor" strokeWidth={0} /> : <Play size={17} fill="currentColor" strokeWidth={0} />}</button>
          <button type="button" title={t.next} aria-label={t.next} disabled={!state.canSkip} onClick={() => bar.act('next')}><SkipForward size={19} fill="currentColor" /></button>
        </div>
      </div>
      {lines && <p key={line} className="lyric" title={lines[line]?.text}>{lines[line]?.text || '···'}</p>}
      <span aria-hidden className="line" style={{ transform: `scaleX(${state.progress})` }} />
    </div>
  )
}
createRoot(document.querySelector('#bar')!).render(<Bar />)
