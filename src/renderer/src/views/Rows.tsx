import type { Track } from '@shared/types'
import { Ellipsis, Heart, Pause, Play, Volume2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { clock } from '../format'
import { useNav, useReduce, useScale, useWheel } from '../hooks'
import { useT } from '../i18n'
import { useLibrary } from '../state/library'
import { useCurrent, usePlayer } from '../state/player'
import { isMenuKey, type MenuItem, useUi } from '../state/ui'
import { IconButton } from '../ui/Controls'

export interface Row { key: string; title: string; subtitle: string; track?: Track; duration?: number }
interface Props {
  view: string
  rows: Row[]
  onOpen(index: number): void
  menu?(index: number): MenuItem[]
  onKey?(event: KeyboardEvent, index: number): boolean
  /** Spielt genau diese Zeile gerade? In der Warteschlange zaehlt die Stelle, sonst der Song. */
  playingIndex?: number
}
const ROW = 84

export function Rows({ view, rows, onOpen, menu, onKey, playingIndex }: Props) {
  const t = useT()
  const { u } = useScale()
  const reduce = useReduce()
  const box = useRef<HTMLDivElement>(null)
  const rowHeight = Math.round(ROW * u)
  const [space, setSpace] = useState(420)
  // Der Platz aendert sich auch ohne neue Fenstergroesse, zum Beispiel wenn der Mini-Player erscheint
  useLayoutEffect(() => {
    const watch = new ResizeObserver(() => setSpace(box.current!.clientHeight))
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    if (!(document.activeElement instanceof HTMLInputElement)) box.current!.focus({ preventScroll: true })
  }, [])
  const visible = Math.max(1, Math.floor(space / rowHeight))

  const remembered = useUi((s) => s.selected[view]) ?? 0
  const index = Math.max(0, Math.min(remembered, rows.length - 1))
  const [first, setFirst] = useState(() => Math.max(0, index - 1))
  const last = Math.max(0, rows.length - visible)
  let top = Math.min(first, last)
  if (index < top) top = index
  else if (index > top + visible - 1) top = index - visible + 1
  const select = (i: number): void => useUi.getState().select(view, i)

  const move = (by: number): void => {
    const next = Math.max(0, Math.min(rows.length - 1, index + by))
    select(next)
    // Eine Zeile Vorschau in Laufrichtung
    setFirst(Math.max(0, Math.min(last, next < top + 1 ? next - 1 : next > top + visible - 2 ? next - visible + 2 : top)))
  }
  const wheel = useWheel((by) => {
    const next = Math.max(0, Math.min(last, top + by))
    setFirst(next)
    select(Math.max(next, Math.min(next + visible - 1, index + (next - top))))
  })
  const openMenu = (x: number, y: number, i: number): void => {
    select(i)
    if (menu) useUi.getState().set({ menu: { x, y, items: menu(i) } })
  }
  useNav({ move, open: () => rows[index] && onOpen(index), key: (e) => {
    if (e.key === 'PageDown') return move(visible), true
    if (e.key === 'PageUp') return move(-visible), true
    if (e.key === 'Home') return move(-rows.length), true
    if (e.key === 'End') return move(rows.length), true
    if (isMenuKey(e) && rows[index]) {
      const r = box.current!.getBoundingClientRect()
      return openMenu(r.left + 60, r.top + (index - top) * rowHeight + 40, index), true
    }
    return onKey?.(e, index) ?? false
  } })

  const nowId = useCurrent()?.id
  const running = usePlayer((s) => s.state === 'playing' || s.state === 'loading')
  const toggle = usePlayer((s) => s.toggle)
  const likes = useLibrary((s) => s.likes)
  const liked = useMemo(() => new Set(likes.map((l) => l.id)), [likes])
  const slice = rows.slice(Math.max(0, top - 3), top + visible + 4)
  const base = Math.max(0, top - 3)

  return (
    <div ref={box} onWheel={wheel} role="grid" tabIndex={0} aria-rowcount={rows.length} aria-label={t.songs} aria-activedescendant={rows[index] ? `${view}-${index}` : undefined}
      className="absolute inset-0 overflow-hidden rounded-[calc(var(--u)*39)] outline-none [mask-image:linear-gradient(to_bottom,#000_calc(100%-var(--u)*56),transparent)]">
      <div className={reduce ? '' : 'transition-transform duration-160 ease-out'} style={{ transform: `translateY(${-top * rowHeight}px)` }}>
        {slice.map((row, i) => {
          const at = base + i
          const on = at === index
          const isNow = playingIndex === undefined ? !!row.track && row.track.id === nowId : at === playingIndex
          const far = Math.abs(at - index)
          return (
            <div key={row.key} id={`${view}-${at}`} role="row" aria-rowindex={at + 1} aria-selected={on} style={{ transform: `translateY(${at * rowHeight}px)`, height: rowHeight }}
              className="absolute inset-x-0" onPointerMove={() => !on && select(at)} onClick={() => onOpen(at)} onContextMenu={(e) => { e.preventDefault(); openMenu(e.clientX, e.clientY, at) }}>
              <div className={`flex h-[calc(100%-var(--u)*6)] items-center gap-4 rounded-full border-2 px-8 ${on ? 'border-ink' : 'border-transparent'}`} style={{ opacity: on ? 1 : Math.max(0.75, 0.95 - far * 0.07) }}>
                <div role="gridcell" className="min-w-0 flex-1">
                  <p className="shadow-text flex items-center gap-2 text-row leading-tight font-medium tracking-[-0.01em]">
                    {isNow && !on && <Volume2 aria-label={t.nowPlaying} className="size-[0.8em] shrink-0" />}<span className="truncate">{row.title}</span>
                  </p>
                  {row.subtitle && <p className="shadow-text truncate text-meta text-ink-2">{row.subtitle}</p>}
                </div>
                {on && row.track && <div role="gridcell" className="flex" onClick={(e) => e.stopPropagation()}>
                  <IconButton label={liked.has(row.track.id) ? t.unlike : t.like} on={liked.has(row.track.id)} onClick={() => useLibrary.getState().toggleLike(row.track!)}><Heart fill={liked.has(row.track.id) ? 'currentColor' : 'none'} /></IconButton>
                  {menu && <IconButton label={t.more} onClick={(e) => openMenu(e.clientX, e.clientY, at)}><Ellipsis /></IconButton>}
                </div>}
                {!!row.duration && <span role="gridcell" className="num text-tiny text-ink-2">{clock(row.duration)}</span>}
                {on && row.track && (
                  <div role="gridcell"><button type="button" tabIndex={-1} aria-label={isNow && running ? t.pause : t.play} className="press grid size-11 shrink-0 place-items-center rounded-full bg-ink text-ground"
                    onClick={(e) => { e.stopPropagation(); isNow ? toggle() : onOpen(at) }}>
                    {isNow && running ? <Pause fill="currentColor" strokeWidth={0} className="size-[45%]" /> : <Play fill="currentColor" strokeWidth={0} className="size-[45%] translate-x-[6%]" />}
                  </button></div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
