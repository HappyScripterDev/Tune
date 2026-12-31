import { Heart, ListMusic, MicVocal, Moon, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { useT } from '../i18n'
import { useLibrary } from '../state/library'
import { useCanSkip, useCurrent, usePlayer } from '../state/player'
import { useUi } from '../state/ui'

export const IconButton = ({ label, on, children, onClick, disabled, className = '' }: { label: string; on?: boolean; children: ReactNode; onClick(e: React.MouseEvent): void; disabled?: boolean; className?: string }) => (
  <button type="button" className={`icon-btn press no-drag ${className}`} aria-label={label} title={label} aria-pressed={on} disabled={disabled} onClick={onClick}>{children}</button>
)

export function PlayButton({ big }: { big?: boolean }) {
  const t = useT()
  const playing = usePlayer((s) => s.state === 'playing' || s.state === 'loading')
  const toggle = usePlayer((s) => s.toggle)
  return (
    <button type="button" aria-label={playing ? t.pause : t.play} title={playing ? t.pause : t.play} onClick={toggle} className={`press grid place-items-center rounded-full bg-ink text-ground ${big ? 'size-14 [&_svg]:size-6' : 'size-10 [&_svg]:size-[45%]'}`}>
      {playing ? <Pause fill="currentColor" strokeWidth={0} /> : <Play fill="currentColor" strokeWidth={0} className="translate-x-[6%]" />}
    </button>
  )
}

export function Transport({ big }: { big?: boolean }) {
  const t = useT()
  const { next, previous, toggleShuffle, cycleRepeat } = usePlayer.getState()
  const canSkip = useCanSkip()
  const shuffle = usePlayer((s) => s.queue.shuffle)
  const repeat = usePlayer((s) => s.queue.repeat)
  const repeatLabel = repeat === 'off' ? t.repeatOff : repeat === 'all' ? t.repeatAll : t.repeatOne
  return (
    <div className="flex items-center gap-2">
      <IconButton label={t.shuffle} on={shuffle} onClick={toggleShuffle}><Dotted on={shuffle}><Shuffle /></Dotted></IconButton>
      <IconButton label={t.previous} on onClick={previous}><SkipBack fill="currentColor" /></IconButton>
      <PlayButton big={big} />
      <IconButton label={t.next} on disabled={!canSkip} onClick={next}><SkipForward fill="currentColor" /></IconButton>
      <IconButton label={repeatLabel} on={repeat !== 'off'} onClick={cycleRepeat}><Dotted on={repeat !== 'off'}>{repeat === 'one' ? <Repeat1 /> : <Repeat />}</Dotted></IconButton>
    </div>
  )
}
const Dotted = ({ on, children }: { on: boolean; children: ReactNode }) => (
  <span className="relative grid place-items-center">{children}{on && <span className="absolute -bottom-2 size-1 rounded-full bg-ink" />}</span>
)

/** Shared by the mini player and the now playing view */
let loud = 0.7
export function Volume() {
  const t = useT()
  const volume = useLibrary((s) => s.settings.volume)
  const setVolume = usePlayer((s) => s.setVolume)
  const Icon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2
  return (
    <div className="flex items-center gap-1">
      <IconButton label={t.volume} onClick={() => { if (volume > 0) loud = volume; setVolume(volume > 0 ? 0 : loud) }}><Icon /></IconButton>
      <input type="range" className="slider w-20" min={0} max={1} step={0.01} value={volume} aria-label={t.volume} style={{ '--at': `${volume * 100}%` } as CSSProperties} onChange={(e) => setVolume(Number(e.target.value))} />
    </div>
  )
}

export function LikeButton() {
  const t = useT()
  const track = useCurrent()
  const liked = useLibrary((s) => !!track && s.likes.some((l) => l.id === track.id))
  if (!track) return null
  return <IconButton label={liked ? t.unlike : t.like} on={liked} onClick={() => useLibrary.getState().toggleLike(track)}><Heart fill={liked ? 'currentColor' : 'none'} /></IconButton>
}
const NAPS = [15, 30, 60]
export function SleepButton() {
  const t = useT()
  const on = usePlayer((s) => s.sleepAt !== undefined)
  const open = (e: React.MouseEvent): void => {
    const { sleepAt, setSleep } = usePlayer.getState()
    const r = e.currentTarget.getBoundingClientRect()
    useUi.getState().set({ menu: { x: r.left, y: r.top - 8, items: [
      ...(sleepAt ? [{ label: t.sleepOff(Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000))), run: () => setSleep(0) }] : []),
      ...NAPS.map((n) => ({ label: t.sleepIn(n), run: () => { setSleep(n); useUi.getState().say(t.sleepSet(n)) } })),
    ] } })
  }
  return <IconButton label={t.sleep} on={on} onClick={open}><Moon fill={on ? 'currentColor' : 'none'} /></IconButton>
}
export { ListMusic, MicVocal }
