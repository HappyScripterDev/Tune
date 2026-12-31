import { current, next } from '@shared/queue'
import { names } from './format'
import { useLibrary } from './state/library'
import { livePosition, rateOf, usePlayer } from './state/player'
import { useUi } from './state/ui'

/** Keeps the small bar up to date that the main process shows while minimised. */
export function initBar(): void {
  let sent = ''
  let sung = ''
  const lyrics = async (): Promise<void> => {
    const { settings } = useLibrary.getState()
    const track = current(usePlayer.getState().queue)?.track
    if (useUi.getState().visible) return
    const want = track && settings.bar && settings.barLyrics ? track.id : ''
    if (want === sung) return
    sung = want
    window.kulisse.bar.lyrics(null)
    if (!want || !track) return
    const r = await window.kulisse.lyrics(track)
    if (sung !== want) return
    if (r.ok && r.value.kind === 'synced') window.kulisse.bar.lyrics(r.value.lines)
  }
  const update = (): void => {
    const { queue, state, time, duration } = usePlayer.getState()
    const { likes, settings } = useLibrary.getState()
    const track = current(queue)?.track
    // While the bar is out of sight a rough state is enough
    const covered = useUi.getState().visible
    const value = track ? {
      title: track.title, artist: names(track), ...(track.cover ? { cover: track.cover } : {}), playing: state === 'playing' || state === 'loading', liked: likes.some((l) => l.id === track.id),
      canSkip: next(queue, 'skip') !== null, language: settings.language, reduce: settings.reduceMotion, rate: rateOf(track),
      progress: duration && !covered ? Math.round((time / duration) * 400) / 400 : 0,
      time: covered ? 0 : Math.round(Math.max(0, livePosition() + settings.lyricsShift) * 10) / 10,
    } : null
    void lyrics()
    const text = JSON.stringify(value)
    if (text === sent) return
    sent = text
    window.kulisse.bar.show(value)
  }
  update()
  usePlayer.subscribe(update)
  useLibrary.subscribe(update)
  useUi.subscribe((s, old) => s.visible !== old.visible && update())
  window.kulisse.bar.onAction((action) => {
    const p = usePlayer.getState()
    const track = current(p.queue)?.track
    if (action !== 'like') p[action]()
    else if (track) useLibrary.getState().toggleLike(track)
  })
}
