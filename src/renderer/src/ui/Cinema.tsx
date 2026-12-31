import { useEffect } from 'react'
import { useReduce } from '../hooks'
import { usePlayer } from '../state/player'
import { useUi } from '../state/ui'

const QUIET = 4000

/** Kinomodus: laeuft Musik und bewegt sich niemand, treten die Bedienelemente ab und die Balken fahren ein. */
export function Cinema() {
  const reduce = useReduce()
  const ready = useUi((s) => s.routes.at(-1)!.view === 'now' && !s.sound && !s.menu && !s.dialog && s.visible)
  const playing = usePlayer((s) => s.state === 'playing')
  const active = ready && playing
  useEffect(() => {
    const root = document.documentElement
    if (!active) return
    let timer: ReturnType<typeof setTimeout>
    const wake = (): void => {
      delete root.dataset.cinema
      clearTimeout(timer)
      timer = setTimeout(() => (root.dataset.cinema = 'true'), QUIET)
    }
    wake()
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const
    events.forEach((e) => addEventListener(e, wake))
    return () => {
      clearTimeout(timer)
      delete root.dataset.cinema
      events.forEach((e) => removeEventListener(e, wake))
    }
  }, [active])
  if (reduce) return null
  return <div aria-hidden className="pointer-events-none fixed inset-0 z-10"><span className="bar bar-top" /><span className="bar bar-bottom" /></div>
}
