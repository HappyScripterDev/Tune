import { recapOf, type Recap } from '@shared/recap'
import { AnimatePresence, motion } from 'framer-motion'
import { ListPlus, Play } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { names } from '../format'
import { useNav, useReduce, useWheel } from '../hooks'
import { useT } from '../i18n'
import { useLibrary } from '../state/library'
import { usePlayer } from '../state/player'
import { useUi } from '../state/ui'
import { Cover } from '../ui/Cover'
import { Hints } from '../ui/Hints'
import { mosaicOf } from './lists'

const TOP = 50

/** Der Jahresrueckblick: fuenf Bilder nacheinander, mit Pfeilen, Mausrad oder Enter */
export function RecapView({ year }: { year: number }) {
  const t = useT()
  const stats = useLibrary((s) => s.stats.find((x) => x.year === year))
  const recap = useMemo(() => stats && recapOf(stats), [stats])
  if (!recap) return <><p className="absolute top-1/2 left-1/2 -translate-x-1/2 text-meta text-ink-2">{t.recapEmpty}</p><Hints /></>
  return <Scenes recap={recap} />
}

function Scenes({ recap }: { recap: Recap }) {
  const t = useT()
  const reduce = useReduce()
  const [[at, way], setAt] = useState<[number, number]>([0, 1])
  const { year, minutes, songs, artists, different } = recap
  const tracks = songs.slice(0, TOP).map((h) => h.track)
  const best = artists[0]
  const mosaic = mosaicOf(tracks)
  const play = (): void => usePlayer.getState().play(tracks, 0)
  const save = (): void => {
    const title = t.recapPlaylist(year)
    useLibrary.getState().createPlaylist(title, tracks)
    useUi.getState().say(t.recapSaved(title))
  }

  const list = (rows: { key: string; cover?: string; title: string; detail: string }[]): ReactNode => (
    <ol className="mt-6 flex flex-col gap-3">
      {rows.map((r, i) => (
        <li key={r.key} className="recap-row flex items-center gap-4" style={{ animationDelay: `${120 + i * 60}ms` }}>
          <span className="num w-8 text-right text-row text-ink-2">{i + 1}</span>
          <Cover src={r.cover} className="size-14 shrink-0 rounded-[calc(var(--u)*10)]" />
          <span className="min-w-0"><span className="block truncate text-row leading-tight font-medium">{r.title}</span><span className="block truncate text-meta text-ink-2">{r.detail}</span></span>
        </li>
      ))}
    </ol>
  )
  const head = (text: string): ReactNode => <h1 className="text-name leading-[1.1] font-semibold tracking-[-0.025em] text-balance">{text}</h1>
  const scenes: { cover?: string; mosaic?: string[]; body: ReactNode }[] = [
    { mosaic, body: <>{head(t.recapTitle(year))}<p className="mt-5 text-sub leading-snug text-pretty">{t.recapMinutes(minutes)}</p><p className="mt-2 text-sub leading-snug text-ink-2">{t.recapDifferent(different)}</p><p className="mt-6 text-small text-ink-2">{t.recapSpan(year)}</p></> },
    ...(best ? [{ cover: best.cover, body: <><p className="text-sub text-ink-2">{t.recapArtist}</p><h1 className="mt-2 line-clamp-3 pb-1 text-title leading-[1.04] font-extrabold tracking-[-0.035em] text-balance">{best.name}</h1><p className="mt-5 text-sub text-ink-2">{t.recapHeard(Math.round(best.seconds / 60), best.plays)}</p></> }] : []),
    { cover: songs[0]!.track.cover, body: <>{head(t.recapSongs)}{list(songs.slice(0, 5).map((h) => ({ key: h.track.id, cover: h.track.cover, title: h.track.title, detail: `${names(h.track)}, ${t.recapPlays(h.plays)}` })))}</> },
    ...(artists.length > 1 ? [{ cover: artists[1]!.cover, body: <>{head(t.recapArtists)}{list(artists.slice(0, 5).map((a) => ({ key: a.name, cover: a.cover, title: a.name, detail: t.recapHeard(Math.round(a.seconds / 60), a.plays) })))}</> }] : []),
    { mosaic, body: <>{head(t.recapAgain(year))}<p className="mt-3 text-sub text-ink-2">{t.recapTop(tracks.length)}</p><div className="mt-7 flex gap-3"><button type="button" className="btn press" onClick={play}><Play fill="currentColor" strokeWidth={0} />{t.play}</button><button type="button" className="btn btn-quiet press" onClick={save}><ListPlus />{t.recapSave}</button></div></> },
  ]
  const scene = scenes[at]!
  const last = at === scenes.length - 1
  const go = (to: number): void => {
    if (to !== at && scenes[to]) setAt([to, to > at ? 1 : -1])
  }
  const wheel = useWheel((by) => go(at + by))
  useNav({ move: (by) => go(at + by), open: () => (last ? play() : go(at + 1)) })
  useEffect(() => useUi.getState().set({ hoverCover: scene.cover ?? mosaic[0] }), [at])
  const shift = reduce ? 0 : 40

  return (
    <div className="absolute inset-0" onWheel={wheel}>
      <AnimatePresence initial={false} custom={way}>
        <motion.div key={at} custom={way} className="absolute inset-x-0 flex items-center gap-[calc(var(--u)*64)] px-[calc(50%-var(--u)*480)]" style={{ top: 'calc(50% - var(--u) * 210)', height: 'calc(var(--u) * 370)' }}
          variants={{ in: (d: number) => ({ opacity: 0, transform: `translateY(${d * shift}px)` }), on: { opacity: 1, transform: 'translateY(0px)' }, out: (d: number) => ({ opacity: 0, transform: `translateY(${d * -shift}px)` }) }}
          initial="in" animate="on" exit="out" transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>
          <Cover src={scene.cover} mosaic={scene.mosaic} className="size-[calc(var(--u)*370)] shrink-0 rounded-cover shadow-[0_24px_60px_rgb(0_0_0/0.45)]" />
          <div className="shadow-text min-w-0 flex-1">{scene.body}</div>
        </motion.div>
      </AnimatePresence>
      <div className="absolute top-1/2 right-4 flex -translate-y-1/2 flex-col">
        {scenes.map((_, i) => <button key={i} type="button" aria-label={t.recapPage(i + 1, scenes.length)} aria-current={i === at ? 'step' : undefined} className="press grid size-7 place-items-center" onClick={() => go(i)}><span className={`w-1 rounded-full bg-ink transition-opacity duration-200 ${i === at ? 'h-5' : 'h-2 opacity-45'}`} /></button>)}
      </div>
      <Hints action={last ? t.play : t.recapNext} />
    </div>
  )
}
