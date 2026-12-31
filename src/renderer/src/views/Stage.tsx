import { recapDue } from '@shared/recap'
import { AnimatePresence, animate, motion, type MotionValue, useMotionValue, useTransform } from 'framer-motion'
import { CassetteTape, Ellipsis, FolderPlus, Heart, HardDrive, Library as LibraryIcon, Link, Plus, Search, Sparkles } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { addFolder, askNewPlaylist, mixMenu, mixTitle, ownMenu, trackMenu } from '../actions'
import { names } from '../format'
import { useLoad, useNav, useReduce, useWheel } from '../hooks'
import { errorText, useT } from '../i18n'
import { share } from '../share'
import { useLibrary } from '../state/library'
import { useMixing } from '../state/mixes'
import { useCurrent, usePlayer } from '../state/player'
import { isMenuKey, type MenuItem, type Tab, useUi } from '../state/ui'
import { IconButton } from '../ui/Controls'
import { Cover } from '../ui/Cover'
import { Tilt } from '../ui/Tilt'
import { Hints } from '../ui/Hints'
import { mosaicOf, useFiles } from './lists'

interface Item { key: string; title: string; subtitle: string; cover?: string; mosaic?: string[]; icon?: ReactNode; action: string; open(): void; menu?(): MenuItem[] }

function useItems(tab: Tab): { items: Item[]; first: number; note?: { text: string; retry(): void } } {
  const t = useT()
  const { history, playlists, albums, likes, settings, stats, mixes } = useLibrary()
  const mixing = useMixing((s) => s.busy)
  const files = useFiles()
  const { scan } = files
  const home = useLoad(tab === 'home' ? 'home' : null, () => window.kulisse.music.home())
  const go = useUi((s) => s.go)
  useEffect(() => {
    if (tab === 'files') void scan()
  }, [tab, settings.folders, scan])

  return useMemo(() => {
    const list = (id: string) => () => go({ view: 'list', id })
    const search: Item = { key: 'search', title: t.search, subtitle: t.searchPlaceholder, icon: <Search />, action: t.open, open: () => go({ view: 'search' }) }
    if (tab === 'home') {
      const recent = history.slice(0, 12).map((track, i): Item => ({
        key: `h:${track.id}`, title: track.title, subtitle: [t.recent, names(track)].filter(Boolean).join(' · '), cover: track.cover, action: t.play,
        open: () => usePlayer.getState().play(history.slice(0, 12), i), menu: () => trackMenu(track),
      }))
      const seen = new Set<string>()
      const picks = (home.value ?? []).filter((c) => !seen.has(c.id) && seen.add(c.id)).map((c): Item => ({ key: c.id, title: c.title, subtitle: c.subtitle || t[c.kind], cover: c.cover, action: t.open, open: () => go({ view: 'list', id: c.id, title: c.title, cover: c.cover }) }))
      // In early December the recap comes first
      const year = recapDue(new Date())
      const heard = stats.find((s) => s.year === year)?.tracks.filter((h) => h.plays > 0) ?? []
      const recap: Item[] = year && heard.length > 0 ? [{ key: `recap:${year}`, title: t.recapTitle(year), subtitle: t.recapHint, icon: <Sparkles />, action: t.open, open: () => go({ view: 'recap', year }) }] : []
      const tapes = mixes.items.map((mix): Item => ({
        key: mix.id, title: mixTitle(mix), subtitle: t.mixHints[mix.kind], mosaic: mosaicOf(mix.tracks), action: t.open, open: list(mix.id), menu: () => mixMenu(mix),
      }))
      const fresh = mixes.items.find((m) => m.kind === 'discover')?.tracks ?? []
      const ideas = fresh.slice(0, 8).map((track, i): Item => ({
        key: `i:${track.id}`, title: track.title, subtitle: [t.idea, names(track)].filter(Boolean).join(' · '), cover: track.cover, action: t.play,
        open: () => usePlayer.getState().play(fresh, i), menu: () => trackMenu(track),
      }))
      const start: Item[] = tapes.length > 0 || !settings.mixes ? [] : [{ key: 'mix:start', title: t.mixStart, subtitle: mixing ? t.mixing : t.mixStartHint, icon: <CassetteTape />, action: t.search, open: search.open }]
      const items = [...recap, ...tapes, ...start, ...ideas, ...recent, ...picks]
      const note = home.error ? { text: errorText(home.error), retry: home.retry } : !home.value ? { text: t.loading, retry: home.retry } : undefined
      return { items, first: 0, note }
    }
    if (tab === 'playlists') {
      const items: Item[] = [
        { key: 'import', title: t.importLink, subtitle: t.importHint, icon: <Link />, action: t.open, open: () => go({ view: 'import' }) },
        { key: 'new', title: t.newPlaylist, subtitle: t.newPlaylistHint, icon: <Plus />, action: t.create, open: () => askNewPlaylist() },
        { key: 'likes', title: t.likes, subtitle: t.tracks(likes.length), icon: <Heart fill="currentColor" />, action: t.open, open: list('likes') },
        ...playlists.map((p): Item => ({ key: p.id, title: p.title, subtitle: `${t.playlist} · ${t.tracks(p.tracks.length)}`, mosaic: mosaicOf(p.tracks), action: t.open, open: list(p.id), menu: () => ownMenu(p.id, p.title) })),
        ...albums.filter((a) => a.kind === 'playlist').map((c) => saved(c)),
      ]
      return { items, first: 2 }
    }
    if (tab === 'albums') {
      const items = albums.filter((a) => a.kind !== 'playlist').map((c) => saved(c))
      return { items: items.length > 0 ? items : [{ ...search, key: 'none', title: t.emptyAlbums, subtitle: t.emptyAlbumsHint, icon: <LibraryIcon />, action: t.search }], first: 0 }
    }
    const byAlbum = Map.groupBy(files.tracks, (f) => f.album?.name ?? '')
    const items: Item[] = [
      { key: 'add', title: t.addFolder, subtitle: files.scanning ? t.scanning : t.addFolderHint, icon: <FolderPlus />, action: t.open, open: () => void addFolder() },
      ...(files.tracks.length > 0 ? [{ key: 'all', title: t.allFiles, subtitle: t.tracks(files.tracks.length), icon: <HardDrive />, action: t.open, open: list('local:all') }] : []),
      ...[...byAlbum].map(([name, tracks]): Item => ({ key: `a:${name}`, title: name || t.unknownAlbum, subtitle: [tracks[0]!.artists[0]?.name, t.tracks(tracks.length)].filter(Boolean).join(' · '), cover: tracks.find((x) => x.cover)?.cover, action: t.open, open: list(`local:album:${name}`) })),
    ]
    return { items, first: files.tracks.length > 0 ? 1 : 0 }

    function saved(c: (typeof albums)[number]): Item {
      return { key: c.id, title: c.title, subtitle: c.subtitle || t[c.kind], cover: c.cover, action: t.open, open: () => go({ view: 'list', id: c.id, title: c.title, cover: c.cover }), menu: () => [{ label: t.share, run: () => void share(c.title, [], c.id) }, { label: t.dropAlbum, run: () => useLibrary.getState().toggleCollection(c) }] }
    }
  }, [tab, t, history, playlists, albums, likes.length, files, home.value, home.error, home.retry, go, stats, mixes, mixing])
}

/** Position of a cover by its distance from the active one */
const SIZE = 370
const table = { at: [0, 1, 2, 3], scale: [1, 0.6, 0.5, 0.42], x: [0, 0, -147, -230], y: [0, 219, 324, 420], opacity: [1, 1, 1, 0] }
const mix = (row: number[], d: number): number => {
  const i = Math.min(Math.floor(d), 2)
  return row[i]! + (row[i + 1]! - row[i]!) * Math.min(d - i, 1)
}

function StackCover({ item, index, pos, active, onClick, onMenu }: { item: Item; index: number; pos: MotionValue<number>; active: boolean; onClick(): void; onMenu(e: React.MouseEvent): void }) {
  const transform = useTransform(pos, (p) => {
    const d = index - p
    const a = Math.abs(d)
    return `translate(calc(var(--u) * ${mix(table.x, a).toFixed(2)}), calc(var(--u) * ${(Math.sign(d) * mix(table.y, a)).toFixed(2)})) scale(${mix(table.scale, a).toFixed(4)})`
  })
  const opacity = useTransform(pos, (p) => mix(table.opacity, Math.abs(index - p)))
  const zIndex = useTransform(pos, (p) => 10 - Math.round(Math.abs(index - p)))
  return (
    <motion.button type="button" tabIndex={-1} aria-hidden={!active} aria-label={item.title} style={{ transform, opacity, zIndex, width: `calc(var(--u) * ${SIZE})`, height: `calc(var(--u) * ${SIZE})` }}
      className={`absolute top-0 left-0 will-change-transform rounded-cover`} onClick={onClick} onContextMenu={onMenu}>
      <Tilt on={active}><Cover src={item.cover} mosaic={item.mosaic} icon={item.icon} hero={active} className={`size-full rounded-cover ${active ? 'shadow-[0_24px_60px_rgb(0_0_0/0.45)]' : ''}`} /></Tilt>
    </motion.button>
  )
}

export function Stage() {
  const t = useT()
  const tab = useUi((s) => s.tab)
  const { items, first, note } = useItems(tab)
  const reduce = useReduce()
  const remembered = useUi((s) => s.selected[`stage:${tab}`])
  const index = Math.min(remembered ?? first, items.length - 1)
  const pos = useMotionValue(index)
  const before = useRef({ tab, index })
  const [moving, setMoving] = useState(false)
  const playing = !!useCurrent()
  const direction = index >= before.current.index ? 1 : -1

  useEffect(() => {
    const jumped = before.current.tab !== tab || Math.abs(index - pos.get()) > 6
    before.current = { tab, index }
    if (reduce || jumped) return pos.jump(index)
    if (pos.get() === index) return
    const run = animate(pos, index, { type: 'spring', duration: 0.3, bounce: 0 })
    return () => run.stop()
  }, [index, tab, reduce, pos])
  useEffect(() => {
    if (!moving) return
    const timer = setTimeout(() => setMoving(false), 900)
    return () => clearTimeout(timer)
  }, [moving, index])

  const item = items[index]!
  useEffect(() => useUi.getState().set({ hoverCover: item.cover ?? item.mosaic?.[0] }), [item])

  const select = (to: number): void => {
    const next = Math.min(items.length - 1, Math.max(0, to))
    if (next === index) return
    setMoving(true)
    useUi.getState().select(`stage:${tab}`, next)
  }
  const wheel = useWheel((by) => select(index + by))
  const openMenu = (x: number, y: number, of: Item): void => {
    if (of.menu) useUi.getState().set({ menu: { x, y, items: of.menu() } })
  }
  useNav({ move: (by) => select(index + by), open: () => item.open(), key: (e) => {
    if (!isMenuKey(e) || !item.menu) return false
    const r = document.querySelector('[data-hero]')!.getBoundingClientRect()
    openMenu(r.right - 40, r.top + r.height / 2, item)
    return true
  } })
  const menu = (e: React.MouseEvent, of: Item): void => {
    e.preventDefault()
    openMenu(e.clientX, e.clientY, of)
  }
  const from = Math.max(0, index - 3)

  return (
    <div className="absolute inset-0" onWheel={wheel}>
      <div className="absolute left-9" style={{ top: 'calc(50% - var(--u) * 185)' }}>
        {items.slice(from, index + 4).map((it, i) => (
          <StackCover key={it.key} item={it} index={from + i} pos={pos} active={from + i === index} onClick={() => (from + i === index ? it.open() : select(from + i))} onMenu={(e) => menu(e, it)} />
        ))}
      </div>
      <div className="absolute right-9 left-[calc(var(--u)*455)]" style={{ top: 'calc(50% - var(--u) * 62)' }} aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div key={`${tab}:${item.key}`} custom={direction} className="w-full"
            variants={{ in: (d: number) => ({ opacity: 0, transform: `translateY(${reduce ? 0 : d * 24}px)` }), on: { opacity: 1, transform: 'translateY(0px)' }, out: (d: number) => ({ opacity: 0, transform: `translateY(${reduce ? 0 : d * -24}px)` }) }}
            initial="in" animate="on" exit="out" transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}>
            <h1 className="shadow-text line-clamp-2 text-name leading-[1.15] font-medium tracking-[-0.02em] text-balance">{item.title}</h1>
            <p className="shadow-text mt-2 truncate text-sub text-ink-2">{item.subtitle}</p>
            {item.menu && <IconButton label={t.more} className="mt-3 -ml-2" onClick={(e) => openMenu(e.clientX, e.clientY, item)}><Ellipsis /></IconButton>}
          </motion.div>
        </AnimatePresence>
      </div>
      {note && <div className={`absolute left-[calc(var(--u)*455)] flex max-w-[calc(var(--u)*430)] items-center gap-4 text-small text-ink-2 ${playing ? 'bottom-40' : 'bottom-9'}`}><p>{note.text}</p>{note.text !== t.loading && <button type="button" className="btn btn-quiet press" onClick={note.retry}>{t.retry}</button>}</div>}
      <div aria-hidden className="absolute top-1/2 right-6 h-52 w-1 -translate-y-1/2 transition-opacity ease-out" style={{ opacity: moving ? 1 : 0, transitionDuration: moving ? '120ms' : '200ms' }}>
        <div className="h-10 w-full rounded-full bg-ink" style={{ transform: `translateY(calc(var(--u) * ${items.length > 1 ? (index / (items.length - 1)) * 168 : 0}))` }} />
      </div>
      <Hints action={item.action} />
    </div>
  )
}
