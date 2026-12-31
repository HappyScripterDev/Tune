import { names } from '../format'
import { useT } from '../i18n'
import { useCurrent } from '../state/player'
import { useUi } from '../state/ui'
import { IconButton, LikeButton, MicVocal, SleepButton, Transport, Volume } from './Controls'
import { Cover } from './Cover'
import { SoundButton } from './SoundPanel'
import { Progress } from './Progress'

export function MiniPlayer() {
  const t = useT()
  const track = useCurrent()
  const go = useUi((s) => s.go)
  if (!track) return null
  return (
    <section aria-label={t.nowPlaying} className="dock absolute z-15 bottom-3.5 left-1/2 grid w-[min(calc(var(--u)*840),calc(100vw-380px))] -translate-x-1/2 grid-cols-[minmax(0,1fr)_minmax(0,calc(var(--u)*270))_minmax(0,1fr)] items-center gap-x-3 py-2.5 pr-4 pl-3">
      <div className="flex min-w-0 items-center gap-1">
        <button type="button" className="press flex min-w-0 items-center gap-3 rounded-[calc(var(--u)*20)] pr-2 text-left" onClick={() => go({ view: 'now', lyrics: false })}>
          <Cover src={track.cover} className="size-14 shrink-0 rounded-[calc(var(--u)*20)]" />
          <span className="min-w-0"><span className="block truncate text-small font-semibold">{track.title}</span>{track.artists.length > 0 && <span className="block truncate text-tiny text-ink-2">{names(track)}</span>}</span>
        </button>
        <LikeButton />
      </div>
      <div className="flex flex-col items-center"><Transport /><Progress className="-mb-1 w-full [&>span]:w-auto [&>span]:min-w-[2.6em]" /></div>
      <div className="flex items-center justify-end max-[1100px]:[&_.slider]:w-14"><IconButton label={t.lyrics} onClick={() => go({ view: 'now', lyrics: true })}><MicVocal /></IconButton><SoundButton /><div className="max-[1100px]:hidden"><SleepButton /></div><Volume /></div>
    </section>
  )
}
