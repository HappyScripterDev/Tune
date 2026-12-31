import { activeIndex } from '@shared/lyrics'
import type { LyricLine, Size } from '@shared/types'
import { Captions, Maximize, Minimize, Share2 } from 'lucide-react'
import { type CSSProperties, memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { names } from '../format'
import { useLoad, useNav, useReduce } from '../hooks'
import { errorText, useT } from '../i18n'
import { canShare, share } from '../share'
import { useLibrary } from '../state/library'
import { livePosition, useCurrent, usePlayer } from '../state/player'
import { useUi } from '../state/ui'
import { IconButton, LikeButton, ListMusic, MicVocal, SleepButton, Transport, Volume } from '../ui/Controls'
import { Cover } from '../ui/Cover'
import { SoundButton } from '../ui/SoundPanel'
import { Tilt } from '../ui/Tilt'
import { Hints } from '../ui/Hints'
import { Progress } from '../ui/Progress'

export function NowView({ lyrics }: { lyrics: boolean }) {
  const t = useT()
  const track = useCurrent()
  const go = useUi((s) => s.go)
  const fullscreen = useUi((s) => s.fullscreen)
  useNav({ move: (by) => usePlayer.getState().setVolume(Math.min(1, Math.max(0, volumeNow() - by * 0.05))), open: () => usePlayer.getState().toggle() })
  if (!track) return <><p className="absolute top-1/2 left-1/2 -translate-x-1/2 text-meta text-ink-2">{t.emptyQueue}</p><Hints /></>

  const buttons = (
    <div className="flex items-center">
      <LikeButton />
      <SoundButton />
      <IconButton label={t.lyrics} on={lyrics} onClick={() => go({ view: 'now', lyrics: !lyrics })}><MicVocal /></IconButton>
      <IconButton label={t.karaoke} onClick={() => go({ view: 'now', lyrics: true, karaoke: true })}><Captions /></IconButton>
      <IconButton label={t.queue} onClick={() => go({ view: 'list', id: 'queue' })}><ListMusic /></IconButton>
      <SleepButton />
      {canShare([track]) && <IconButton label={t.share} onClick={() => void share(track.title, [track])}><Share2 /></IconButton>}
      <IconButton label={fullscreen ? t.exitFullscreen : t.fullscreen} onClick={() => window.kulisse.window.setFullscreen(!fullscreen)}>{fullscreen ? <Minimize /> : <Maximize />}</IconButton>
    </div>
  )
  const cover = <Tilt><Cover hero src={track.cover} className="size-full rounded-cover shadow-[0_24px_60px_rgb(0_0_0/0.45)]" /></Tilt>
  if (lyrics) return (
    <div className="absolute inset-0">
      <div className="absolute left-[11%] w-[calc(var(--u)*320)]" style={{ top: 'calc(50% - var(--u) * 275)' }}>
        <div className="size-[calc(var(--u)*320)]">{cover}</div>
        <h1 className="shadow-text mt-5 truncate text-row font-semibold">{track.title}</h1>
        <p className="shadow-text truncate text-meta text-ink-2">{names(track)}</p>
        <div className="chrome"><Progress className="mt-3 [&>span]:w-auto [&>span]:min-w-[3em]" rest />
        <div className="mt-2 flex justify-center"><Transport big /></div>
        <div className="mt-2 flex flex-col items-center">{buttons}<Volume /></div></div>
      </div>
      <Lyrics key={track.id} />
      {!fullscreen && <Hints />}
    </div>
  )
  return (
    <div className="absolute inset-0">
      <div key={track.id} className="hero-now absolute left-[17%] size-[calc(var(--u)*397)]" style={{ top: 'calc(50% - var(--u) * 210)' }}>{cover}</div>
      <div className="absolute left-[calc(17%+var(--u)*433)] w-[calc(var(--u)*422)]" style={{ top: '50%', transform: 'translateY(-50%)' }}>
        <div key={track.id} className="reveal">
          <h1 className="shadow-text line-clamp-3 pb-1 text-title leading-[1.06] font-extrabold tracking-[-0.035em] text-balance">{track.title}</h1>
          <p className="shadow-text mt-3 truncate text-row">{names(track)}</p>
        </div>
        {track.album && <p className="shadow-text mt-1 truncate text-small text-ink-2">{track.album.name}</p>}
        <div className="chrome"><Progress className="mt-7 [&>span]:w-auto [&>span]:min-w-[3em]" rest />
        <div className="mt-3 flex justify-center"><Transport big /></div>
        <div className="mt-3 flex items-center justify-between">{buttons}<Volume /></div></div>
      </div>
      {!fullscreen && <Hints />}
    </div>
  )
}
const volumeNow = (): number => useLibrary.getState().settings.volume

/** Giant lyrics across the whole window */
export function Karaoke() {
  const t = useT()
  const track = useCurrent()
  const go = useUi((s) => s.go)
  const fullscreen = useUi((s) => s.fullscreen)
  useNav({ move: () => {}, open: () => usePlayer.getState().toggle() })
  if (!track) return <><p className="absolute top-1/2 left-1/2 -translate-x-1/2 text-meta text-ink-2">{t.emptyQueue}</p><Hints /></>
  return (
    <div className="absolute inset-0">
      <Lyrics key={track.id} big />
      <div className="chrome dock absolute inset-x-9 bottom-4 px-6 py-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-8">
        <div className="min-w-0"><h1 className="truncate text-meta font-semibold">{track.title}</h1><p className="truncate text-small text-ink-2">{names(track)}</p></div>
        <div className="w-100"><div className="flex justify-center"><Transport /></div><Progress className="mt-1" rest /></div>
        <div className="flex items-center justify-end">
          <LikeButton />
          <IconButton label={t.karaokeOff} on onClick={() => go({ view: 'now', lyrics: true })}><Captions /></IconButton>
          <IconButton label={fullscreen ? t.exitFullscreen : t.fullscreen} onClick={() => window.kulisse.window.setFullscreen(!fullscreen)}>{fullscreen ? <Minimize /> : <Maximize />}</IconButton>
          <Volume />
        </div>
      </div>
    </div>
  )
}

const SCALE: Record<Size, number> = { small: 0.8, normal: 1, large: 1.25 }

function Lyrics({ big }: { big?: boolean }) {
  const t = useT()
  const track = useCurrent()!
  const { value, error, retry } = useLoad(`lyrics:${track.id}`, () => window.kulisse.lyrics(track))
  const box = big ? 'absolute inset-x-[7%] top-0 bottom-0' : 'absolute top-0 right-[5%] bottom-0 left-[48%]'
  if (value?.kind === 'synced') return <Synced lines={value.lines} className={box} big={big} />
  if (value?.kind === 'plain') return <div className={`${box} overflow-y-auto py-32 pr-4 whitespace-pre-line select-text ${big ? 'text-center text-[calc(var(--u)*40)] leading-snug font-semibold [mask-image:linear-gradient(to_bottom,transparent_8%,#000_20%,#000_74%,transparent_84%)]' : 'text-[max(16px,calc(var(--u)*21))] leading-relaxed'}`}>{value.text}</div>
  return (
    <div className={`${box} flex flex-col ${big ? 'items-center' : 'items-start'} justify-center gap-4 text-row text-ink-2`}>
      <p>{error ? errorText(error) : !value ? t.loading : value.kind === 'instrumental' ? t.instrumental : t.noLyrics}</p>
      {error && <button type="button" className="btn btn-quiet press" onClick={retry}>{t.retry}</button>}
    </div>
  )
}

function Synced({ lines, className, big }: { lines: LyricLine[]; className: string; big?: boolean }) {
  const reduce = useReduce()
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const { lyricsSize, lyricsShift } = useLibrary((s) => s.settings)
  const [at, setAt] = useState({ line: -1, word: -1 })
  const [shift, setShift] = useState(0)
  const [hand, setHand] = useState<number>()

  useEffect(() => {
    let frame = 0
    const tick = (): void => {
      const time = livePosition() + 0.05 + lyricsShift
      const line = activeIndex(lines, time)
      const words = lines[line]?.words
      const word = words ? activeIndex(words, time) : -1
      setAt((old) => (old.line === line && old.word === word ? old : { line, word }))
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [lines, lyricsShift])
  useLayoutEffect(() => {
    const place = (): void => {
      const el = list.current?.children[Math.max(0, at.line)] as HTMLElement | undefined
      if (el && box.current) setShift(box.current.clientHeight * 0.42 - el.offsetTop - el.offsetHeight / 2)
    }
    place()
    addEventListener('resize', place)
    return () => removeEventListener('resize', place)
  }, [at.line, lyricsSize])
  // After scrolling by hand the text returns to the current line
  useEffect(() => {
    if (hand === undefined) return
    const timer = setTimeout(() => setHand(undefined), 3500)
    return () => clearTimeout(timer)
  }, [hand])

  return (
    <div ref={box} style={{ '--ly': SCALE[lyricsSize] } as CSSProperties} className={`${className} overflow-hidden [mask-image:linear-gradient(to_bottom,transparent_7%,#000_24%,#000_70%,transparent_88%)]`} onWheel={(e) => {
      const min = box.current!.clientHeight * 0.42 - list.current!.offsetHeight
      const by = e.deltaY
      setHand((h) => Math.min(box.current!.clientHeight * 0.42, Math.max(min, (h ?? shift) - by)))
    }}>
      <div ref={list} className={reduce || hand !== undefined ? '' : 'transition-transform duration-400 ease-out'} style={{ transform: `translateY(${hand ?? shift}px)` }}>
        {lines.map((line, i) => <Line key={i} shift={lyricsShift} big={big} line={line} active={i === at.line} far={hand !== undefined ? 0 : Math.min(4, Math.abs(i - Math.max(0, at.line)))} word={i === at.line ? at.word : -1} />)}
      </div>
    </div>
  )
}
const Line = memo(({ line, active, far, word, big, shift }: { shift: number; big?: boolean; line: LyricLine; active: boolean; far: number; word: number }) => (
  <button type="button" tabIndex={-1} data-big={big} data-active={active} data-far={far} onClick={() => usePlayer.getState().seek(Math.max(0, line.start - shift))}
    className={`lyric shadow-text block w-full ${big ? 'py-[calc(var(--u)*20)] text-center text-[calc(var(--u)*66*var(--ly))] leading-[1.1] font-bold tracking-[-0.03em] text-balance' : 'py-[calc(var(--u)*13)] text-left text-[max(16px,calc(var(--u)*28*var(--ly)))] leading-snug font-semibold tracking-[-0.01em]'}`}>
    {active && line.words ? line.words.map((w, i) => <span key={i} className="word" data-sung={i <= word}>{w.text}</span>) : line.text || <span aria-hidden>···</span>}
  </button>
))
