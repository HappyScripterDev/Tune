import { Link } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { sharePart } from '@shared/links'
import { useNav } from '../hooks'
import { errorText, useT } from '../i18n'
import { useLibrary } from '../state/library'
import { openShared } from '../share'
import { isLiving } from '../state/sync'
import { useUi } from '../state/ui'
import { Hints } from '../ui/Hints'

export function ImportView({ url = '' }: { url?: string }) {
  const t = useT()
  const [value, setValue] = useState(url)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const live = useRef(true)
  useEffect(() => {
    live.current = true
    return () => void (live.current = false)
  }, [])
  const run = async (): Promise<void> => {
    if (busy || !value.trim()) return
    if (sharePart(value)) return openShared(value)
    setBusy(true)
    setProblem('')
    const r = await window.kulisse.importLink(value.trim())
    // The result counts even if you went somewhere else meanwhile
    if (live.current) setBusy(false)
    if (!r.ok) return live.current ? setProblem(errorText(r.code)) : useUi.getState().say(errorText(r.code))
    const living = isLiving(value, r.value.tracks)
    const id = useLibrary.getState().createPlaylist(r.value.title.slice(0, 200), r.value.tracks, living ? value.trim() : undefined)
    const ui = useUi.getState()
    ui.say([`${t.imported(r.value.tracks.length)}.`, r.value.missing ? t.missing(r.value.missing) : '', r.value.truncated ? t.truncated : living ? t.willRefresh : ''].filter(Boolean).join(' '))
    if (!live.current) return
    ui.back()
    ui.go({ view: 'list', id })
  }
  useNav({ move: () => {}, open: () => void run() })
  return (
    <div className="absolute inset-0">
      <form className="absolute top-[38%] left-1/2 w-[calc(var(--u)*680)] -translate-x-1/2" onSubmit={(e) => { e.preventDefault(); void run() }}>
        <h1 className="shadow-text text-name font-medium tracking-[-0.02em]">{t.importLink}</h1>
        <div className="mt-6 flex items-center gap-4 border-b-[3px] border-ink pb-3">
          <Link className="size-6 shrink-0" />
          <input autoFocus autoComplete="off" spellCheck={false} aria-label={t.importPlaceholder} aria-invalid={!!problem} aria-describedby="import-note" placeholder={t.importPlaceholder} value={value} onChange={(e) => { setValue(e.target.value); setProblem('') }} className="min-w-0 flex-1 bg-transparent text-row outline-none placeholder:text-ink-3" />
          <button type="submit" disabled={busy || !value.trim()} className="btn press">{busy ? t.importing : t.importGo}</button>
        </div>
        <p id="import-note" role={problem ? 'alert' : undefined} className={`mt-4 text-small ${problem ? 'text-alert' : 'text-ink-2'}`}>{problem || t.importHelp}</p>
      </form>
      <Hints />
    </div>
  )
}
