import { AnimatePresence, motion } from 'framer-motion'
import { type CSSProperties, memo, useEffect, useRef } from 'react'
import { useLoad, useReduce } from '../hooks'
import { bass } from '../sound/engine'
import { useLibrary } from '../state/library'
import { useCurrent, usePlayer } from '../state/player'
import { useUi } from '../state/ui'

/** Ohne Musik: Petrol, Pflaume, Nachtblau, Rost */
const REST = ['hsl(196 52% 21%)', 'hsl(322 34% 20%)', 'hsl(226 46% 21%)', 'hsl(16 48% 20%)']
const SPOTS = [
  { x: 78, y: 12, dx: -14, dy: 10, t: 52 }, { x: 18, y: 88, dx: 12, dy: -9, t: 64 },
  { x: 96, y: 92, dx: -10, dy: -14, t: 43 }, { x: 34, y: 4, dx: 16, dy: 12, t: 70 },
]

const Light = memo(({ colors }: { colors: string[] }) => (
  <>
    {SPOTS.map((s, i) => (
      <div key={i} className="blob" style={{ left: `${s.x}%`, top: `${s.y}%`, '--c': colors[i], '--dx': `${s.dx}vmax`, '--dy': `${s.dy}vmax`, '--t': `${s.t}s` } as CSSProperties} />
    ))}
  </>
))

/** Scheinwerfer von oben, die mit dem Bass aufgehen */
function Beams({ color }: { color: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let frame = 0
    let level = 0
    const tick = (): void => {
      const now = bass()
      // Schnell hell, langsam dunkel, wie eine Lampe
      level += (now - level) * (now > level ? 0.35 : 0.06)
      const el = box.current
      if (el) {
        el.style.opacity = (0.3 + level * 0.7).toFixed(3)
        el.style.transform = `scaleY(${(1 + level * 0.06).toFixed(4)})`
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <div ref={box} className="absolute inset-0 origin-top will-change-[opacity,transform]" style={{ '--c': color } as CSSProperties}>
      <div className="beam" style={{ left: '30%', '--from': '-13deg', '--to': '-5deg', '--t': '19s' } as CSSProperties} />
      <div className="beam" style={{ left: '74%', '--from': '15deg', '--to': '6deg', '--t': '26s' } as CSSProperties} />
    </div>
  )
}

export function Background() {
  const playing = useCurrent()?.cover
  const idle = usePlayer((s) => s.state === 'idle')
  const looking = useUi((s) => s.hoverCover)
  const visible = useUi((s) => s.visible)
  const reduce = useReduce()
  const wallpaper = useLibrary((s) => s.settings.wallpaper)
  const cover = playing ?? (idle ? looking : undefined)
  const { value } = useLoad(cover ?? null, () => window.kulisse.palette(cover!))
  const colors = value?.length ? value : cover ? undefined : REST
  const [shown, id] = useKept(colors)
  // Dieselbe Lampe beleuchtet auch den Rahmen der Steuerung
  useEffect(() => document.documentElement.style.setProperty('--lamp', shown[0]!), [shown])

  return (
    <div aria-hidden className={`fixed inset-0 overflow-hidden bg-ground ${visible ? '' : 'still'}`}>
      {wallpaper ? (
        <img src="kulisse://media/wallpaper" alt="" className="size-full object-cover" />
      ) : (
        <AnimatePresence initial={false}>
          <motion.div key={id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
            <Light colors={shown} />
          </motion.div>
          {cover && value && (
            <motion.div key={cover} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.2 }}>
              <img src={cover} alt="" className="backdrop" />
            </motion.div>
          )}
        </AnimatePresence>
      )}
      {!reduce && visible && playing && <Beams color={shown[0]!} />}
      <div className={`absolute inset-0 ${wallpaper ? 'bg-[linear-gradient(to_bottom,rgb(11_12_15/.74),rgb(11_12_15/.68)_40%,rgb(11_12_15/.85))]' : 'vignette'}`} />
    </div>
  )
}

/** Haelt die alten Farben, bis die neuen da sind, sonst blitzt der Grund auf. */
let kept = REST
function useKept(colors: string[] | undefined): [string[], string] {
  if (colors) kept = colors
  return [kept, kept.join()]
}
