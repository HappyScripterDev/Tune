import { pack, unpack } from '@shared/session'
import { current } from '@shared/queue'
import { beforeClose, useLibrary } from './library'
import { usePlayer } from './player'

/** Remembers song, position and queue and brings them back at startup. Playing only starts at the press of a button. */
export async function initSession(): Promise<void> {
  const { load, save } = window.kulisse.session
  const old = useLibrary.getState().settings.resume ? await load() : null
  if (old) {
    const queue = unpack(old)
    const duration = current(queue)?.track.duration ?? 0
    // Shortly before the end it is not worth resuming
    const time = duration > 0 && duration - old.time < 10 ? 0 : old.time
    usePlayer.setState({ queue, time, duration, state: current(queue) ? 'paused' : 'idle', at: performance.now() })
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  let saved = 0
  const store = async (): Promise<void> => {
    clearTimeout(timer)
    timer = undefined
    const { queue, time } = usePlayer.getState()
    saved = time
    await save(pack(queue, time))
  }
  usePlayer.subscribe((s, before) => {
    if (s.queue !== before.queue || (s.state === 'paused' && before.state !== 'paused') || Math.abs(s.time - saved) > 15) timer ??= setTimeout(() => void store(), 800)
  })
  beforeClose.push(store)
}
