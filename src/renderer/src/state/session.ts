import { pack, unpack } from '@shared/session'
import { current } from '@shared/queue'
import { beforeClose } from './library'
import { usePlayer } from './player'

/** Merkt sich Lied, Stelle und Warteschlange und holt sie beim Start zurueck. Abgespielt wird erst auf Knopfdruck. */
export async function initSession(): Promise<void> {
  const { load, save } = window.kulisse.session
  const old = await load()
  if (old) {
    const queue = unpack(old)
    const duration = current(queue)?.track.duration ?? 0
    // Kurz vor Schluss lohnt sich das Weiterhoeren nicht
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
