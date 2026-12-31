import { motion, useSpring } from 'framer-motion'
import { type ReactNode, useEffect } from 'react'
import { useReduce } from '../hooks'

/** Das Cover neigt sich zur Maus, als stuende es im Raum. Der Lichtschein wandert gegen die Neigung. */
export function Tilt({ children, on = true }: { children: ReactNode; on?: boolean }) {
  const reduce = useReduce()
  const active = on && !reduce
  const x = useSpring(0, { stiffness: 90, damping: 18 })
  const y = useSpring(0, { stiffness: 90, damping: 18 })
  useEffect(() => {
    if (!active) return
    const move = (e: PointerEvent): void => {
      y.set((e.clientX / innerWidth - 0.5) * 11)
      x.set((0.5 - e.clientY / innerHeight) * 9)
    }
    const rest = (): void => { x.set(0); y.set(0) }
    addEventListener('pointermove', move)
    document.addEventListener('pointerleave', rest)
    return () => {
      removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', rest)
      rest()
    }
  }, [active, x, y])
  return <motion.div className="size-full" style={active ? { rotateX: x, rotateY: y, transformPerspective: 1100 } : undefined}>{children}</motion.div>
}
