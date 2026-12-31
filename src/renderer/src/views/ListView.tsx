import { Bookmark, Ellipsis, Play, Search, Share2, Shuffle, X } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { mixMenu, moveTrack, ownMenu, playlistMenu, trackMenu } from '../actions'
import { names } from '../format'
import { errorText, useT } from '../i18n'
import { canShare, share } from '../share'
import { useLibrary } from '../state/library'
import { usePlayer } from '../state/player'
import { nav, useUi } from '../state/ui'
import { IconButton } from '../ui/Controls'
import { Cover } from '../ui/Cover'
import { Hints } from '../ui/Hints'
import { type ListData, useList } from './lists'
import { type Row, Rows } from './Rows'

/** Layout: titles right-aligned above the list, big cover on the right */
export function ListFrame({ head, tools, cover, children, action, note }: { head: ReactNode; tools?: ReactNode; cover: ReactNode; children?: ReactNode; action?: string; note?: ReactNode }) {
  const playing = usePlayer((s) => s.queue.index >= 0)
  return (
    <div className="absolute inset-0">
      <div className="absolute top-[calc(var(--u)*72)] right-[calc(50%-var(--u)*132)] left-[calc(50%-var(--u)*505)] flex items-start justify-between gap-6">
        <div className="flex shrink-0 items-center gap-1">{tools}</div>
        {head}
      </div>
      <div className={`absolute top-[calc(var(--u)*170)] right-[calc(50%-var(--u)*132)] left-[calc(50%-var(--u)*505)] ${playing ? 'bottom-[calc(var(--u)*122)]' : 'bottom-6'}`}>
        {note && <div className="absolute inset-x-6 top-4 flex flex-col items-start gap-4 text-meta text-ink-2">{note}</div>}
        {children}
      </div>
      <div className="absolute left-[calc(50%+var(--u)*165)] size-[calc(var(--u)*370)]" style={{ top: 'calc(50% - var(--u) * 190)' }}>{cover}</div>
      <Hints action={action} />
    </div>
  )
}
export const Heading = ({ children, sub }: { children: string; sub?: string }) => (
  <div className="min-w-0 text-right">
    <h1 className="shadow-text truncate border-b-[3px] border-ink pb-1.5 pl-8 text-list leading-tight font-medium tracking-[-0.015em]">{children || '\u00a0'}</h1>
    {sub && <p className="shadow-text mt-1.5 truncate text-small text-ink-2">{sub}</p>}
  </div>
)

export function ListView({ id, hint }: { id: string; hint: { title?: string; cover?: string } }) {
  const t = useT()
  const data = useList(id, hint)
  const [filter, setFilter] = useState<string>()
  const queue = usePlayer((s) => s.queue)
  const isQueue = id === 'queue'
  const mine = id.startsWith('own:')

  const shown = useMemo(() => {
    const all = data.tracks.map((track, at) => ({ track, at }))
    const q = filter?.trim().toLowerCase()
    return q ? all.filter(({ track }) => `${track.title} ${names(track)} ${track.album?.name ?? ''}`.toLowerCase().includes(q)) : all
  }, [data.tracks, filter])
  const rows = useMemo(() => shown.map(({ track, at }): Row => ({ key: isQueue ? `q${queue.items[at]?.key}` : `${at}:${track.id}`, title: track.title, subtitle: names(track), track, duration: track.duration })), [shown, isQueue, queue.items])
  const index = Math.min(useUi((s) => s.selected[id]) ?? 0, Math.max(0, rows.length - 1))
  const track = shown[index]?.track

  useEffect(() => {
    if (isQueue && queue.index >= 0) useUi.getState().select(id, queue.index)
    // Only jump to the current track when opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const closeFilter = (): void => {
    const at = shown[index]?.at
    if (at !== undefined) useUi.getState().select(id, at)
    setFilter(undefined)
  }
  const open = (i: number): void => {
    const at = shown[i]?.at
    if (at === undefined) return
    if (isQueue) usePlayer.getState().jump(at)
    else usePlayer.getState().play(data.tracks, at)
  }
  const dropAt = (at: number): void => useLibrary.getState().editPlaylist(id, (p) => ({ ...p, tracks: p.tracks.toSpliced(at, 1) }))
  const shift = (at: number, by: number): void => {
    if (!filter && moveTrack(id, at, by)) useUi.getState().select(id, at + by)
  }
  const menu = (i: number) => {
    const { track: tr, at } = shown[i]!
    return trackMenu(tr, isQueue ? [{ label: t.removeQueue, run: () => usePlayer.getState().remove(queue.items[at]!.key) }] : mine ? [
      ...(filter ? [] : [{ label: t.moveUp, run: () => shift(at, -1) }, { label: t.moveDown, run: () => shift(at, 1) }]),
      { label: t.removePlaylist, run: () => dropAt(at) }] : [])
  }
  const onKey = (e: KeyboardEvent, i: number): boolean => {
    const at = shown[i]?.at
    if (e.ctrlKey && e.key.toLowerCase() === 'f') return setFilter((f) => f ?? ''), true
    if (at === undefined) return false
    if (mine && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) return shift(at, e.key === 'ArrowUp' ? -1 : 1), true
    if (e.key === 'Delete' && mine) return dropAt(at), true
    if (e.key === 'Delete' && isQueue) return usePlayer.getState().remove(queue.items[at]!.key), true
    return false
  }

  const empty = id === 'likes' ? t.emptyLikes : isQueue ? t.emptyQueue : t.emptyList
  const note = data.loading ? <p>{t.loading}</p> : data.error ? <><p>{errorText(data.error)}</p><button type="button" className="btn btn-quiet press" onClick={data.retry}>{t.retry}</button></>
    : rows.length === 0 ? <p>{filter ? t.nothing(filter) : empty}</p> : undefined

  return (
    <ListFrame
      head={filter === undefined ? <Heading sub={data.subtitle}>{data.title}</Heading> : (
        <div className="flex min-w-0 flex-1 items-center border-b-[3px] border-ink">
          <input autoFocus autoComplete="off" aria-label={t.filter} placeholder={t.filter} value={filter} onChange={(e) => { setFilter(e.target.value); useUi.getState().select(id, 0) }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') { e.stopPropagation(); closeFilter() }
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); nav.current?.move(e.key === 'ArrowDown' ? 1 : -1) }
              if (e.key === 'Enter') nav.current?.open()
            }} className="min-w-0 flex-1 bg-transparent pb-1.5 text-list leading-tight outline-none placeholder:text-ink-3" />
          <IconButton label={t.close} onClick={closeFilter}><X /></IconButton>
        </div>
      )}
      tools={<Tools id={id} data={data} onFilter={() => (filter === undefined ? setFilter('') : closeFilter())} />}
      cover={<Cover hero src={track?.cover ?? data.cover} mosaic={track?.cover ? undefined : data.mosaic} className="size-full rounded-cover shadow-[0_24px_60px_rgb(0_0_0/0.45)]" />}
      action={rows.length > 0 ? t.play : undefined} note={note}>
      {rows.length > 0 && <Rows view={id} rows={rows} onOpen={open} menu={menu} onKey={onKey} playingIndex={isQueue ? shown.findIndex((s) => s.at === queue.index) : undefined} />}
    </ListFrame>
  )
}

function Tools({ id, data, onFilter }: { id: string; data: ListData; onFilter(): void }) {
  const t = useT()
  const saved = useLibrary((s) => s.albums.some((a) => a.id === id))
  const { tracks, collection } = data
  if (tracks.length === 0 && !id.startsWith('own:')) return null
  const mix = (): void => {
    const p = usePlayer.getState()
    if (!p.queue.shuffle) p.toggleShuffle()
    p.play(tracks, Math.floor(Math.random() * tracks.length))
  }
  const keep = (): void => {
    const { back, go, say } = useUi.getState()
    const own = useLibrary.getState().createPlaylist(data.title, tracks)
    back()
    go({ view: 'list', id: own })
    say(t.recapSaved(data.title))
  }
  const more = (e: React.MouseEvent): void => useUi.getState().set({ menu: { x: e.clientX, y: e.clientY, items: [
    ...(tracks.length > 0 ? [{ label: t.addQueue, run: () => { usePlayer.getState().add(tracks, 'end'); useUi.getState().say(t.addedQueue) } }, { label: t.addPlaylist, run: () => {}, items: playlistMenu(tracks) }] : []),
    ...(id.startsWith('own:') ? ownMenu(id, data.title) : []),
    ...useLibrary.getState().mixes.items.filter((m) => m.id === id).flatMap(mixMenu),
  ] } })
  return (
    <>
      {id !== 'queue' && tracks.length > 0 && <>
        <button type="button" className="btn press mr-1" onClick={() => usePlayer.getState().play(tracks, 0)}><Play fill="currentColor" strokeWidth={0} />{t.play}</button>
        <IconButton label={t.shuffle} onClick={mix}><Shuffle /></IconButton>
      </>}
      {tracks.length > 0 && <IconButton label={t.filter} onClick={onFilter}><Search /></IconButton>}
      {collection && <IconButton label={saved ? t.dropAlbum : t.keepAlbum} on={saved} onClick={() => useUi.getState().say(useLibrary.getState().toggleCollection(collection) ? t.kept : t.dropped)}><Bookmark fill={saved ? 'currentColor' : 'none'} /></IconButton>}
      {id === 'shared' && tracks.length > 1 && <IconButton label={t.shareKeep} onClick={keep}><Bookmark /></IconButton>}
      {canShare(tracks) && <IconButton label={t.share} onClick={() => void share(data.title, tracks, id)}><Share2 /></IconButton>}
      <IconButton label={t.more} onClick={more}><Ellipsis /></IconButton>
    </>
  )
}
