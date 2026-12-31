import type { SearchKind } from '@shared/types'
import { parseLink, sharePart } from '@shared/links'
import { useEffect, useMemo, useState } from 'react'
import { trackMenu } from '../actions'
import { names } from '../format'
import { useLoad } from '../hooks'
import { errorText, useT } from '../i18n'
import { openShared } from '../share'
import { usePlayer } from '../state/player'
import { nav, useUi } from '../state/ui'
import { Cover } from '../ui/Cover'
import { ListFrame } from './ListView'
import { type Row, Rows } from './Rows'

// Survives coming back from a result
let last: { query: string; kind: SearchKind } = { query: '', kind: 'song' }

export function SearchView() {
  const t = useT()
  const [query, setQuery] = useState(last.query)
  const [kind, setKind] = useState<SearchKind>(last.kind)
  const [asked, setAsked] = useState(last.query.trim())
  useEffect(() => {
    last = { query, kind }
    const timer = setTimeout(() => setAsked(query.trim()), 350)
    return () => clearTimeout(timer)
  }, [query, kind])
  const { value, error, retry } = useLoad(asked.length >= 2 ? `${kind}:${asked}` : null, () => window.kulisse.music.search(asked, kind))

  const rows = useMemo((): Row[] => [
    ...(value?.tracks ?? []).map((track) => ({ key: track.id, title: track.title, subtitle: [names(track), track.album?.name].filter(Boolean).join(' · '), track, duration: track.duration })),
    ...(value?.collections ?? []).map((c) => ({ key: c.id, title: c.title, subtitle: c.subtitle })),
  ], [value])
  const index = Math.min(useUi((s) => s.selected.search) ?? 0, Math.max(0, rows.length - 1))
  const track = value?.tracks[index]
  const collection = value?.collections[index]
  const open = (i: number): void => {
    const song = value?.tracks[i]
    const c = value?.collections[i]
    if (song) usePlayer.getState().playWithRelated(song)
    else if (c) useUi.getState().go({ view: 'list', id: c.id, title: c.title, cover: c.cover })
  }
  const change = (text: string): void => {
    if (sharePart(text)) return openShared(text)
    if (parseLink(text)) return useUi.getState().go({ view: 'import', url: text.trim() })
    setQuery(text)
    useUi.getState().select('search', 0)
  }
  const kinds: [SearchKind, string][] = [['song', t.songs], ['album', t.albums], ['artist', t.artists]]
  const waiting = asked.length >= 2 && !value && !error
  const note = error ? <><p>{errorText(error)}</p><button type="button" className="btn btn-quiet press" onClick={retry}>{t.retry}</button></>
    : asked.length < 2 ? <p>{t.searchEmpty}</p> : waiting ? <p>{t.loading}</p> : rows.length === 0 ? <p>{t.nothing(asked)}</p> : undefined

  return (
    <ListFrame
      head={
        <div className="w-full">
          <input autoFocus autoComplete="off" type="text" spellCheck={false} maxLength={200} aria-label={t.search} placeholder={t.searchPlaceholder} value={query} onChange={(e) => change(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); nav.current?.move(e.key === 'ArrowDown' ? 1 : -1) }
              // Still old results? Then search again first instead of starting the wrong song
              if (e.key === 'Enter') query.trim() === asked ? nav.current?.open() : setAsked(query.trim())
            }}
            className="w-full border-b-[3px] border-ink bg-transparent pb-1.5 text-list leading-tight font-medium tracking-[-0.015em] outline-none placeholder:text-ink-3" />
          <div className="mt-1.5 flex gap-5" role="group" aria-label={t.search}>
            {kinds.map(([id, label]) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => { setKind(id); useUi.getState().select('search', 0) }} className={`press text-small ${kind === id ? 'font-semibold underline decoration-2 underline-offset-4' : 'text-ink-2'}`}>{label}</button>)}
          </div>
        </div>
      }
      cover={(track || collection) && <Cover hero src={track?.cover ?? collection?.cover} className="size-full rounded-cover shadow-[0_24px_60px_rgb(0_0_0/0.45)]" />}
      action={rows.length > 0 ? (track ? t.play : t.open) : undefined} note={note}>
      {rows.length > 0 && <Rows key={`${kind}:${asked}`} view="search" rows={rows} onOpen={open} menu={track ? (i) => trackMenu(value!.tracks[i]!) : undefined} />}
    </ListFrame>
  )
}
