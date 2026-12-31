import type { ErrorCode, Result } from '@shared/types'
import { useIsPresent } from 'framer-motion'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLibrary } from './state/library'
import { type Nav, nav, useUi } from './state/ui'

/** Buehnenmass: 1 bei 1280 x 720, zwischen 0,85 und 1,5 */
export function useScale(): { u: number; height: number } {
  const read = () => ({ u: Math.min(1.5, Math.max(0.85, Math.min(innerHeight / 720, innerWidth / 1280))), height: innerHeight })
  const [size, setSize] = useState(read)
  useEffect(() => {
    const on = (): void => setSize(read())
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
  useLayoutEffect(() => document.documentElement.style.setProperty('--u', `${size.u}px`), [size.u])
  return size
}

/** Form und Sprache des Fensters, gilt auch vor der Anmeldung */
export function useFrame(): void {
  const square = useUi((s) => s.maximized || s.fullscreen)
  const language = useLibrary((s) => s.settings.language)
  useEffect(() => void (document.documentElement.lang = language), [language])
  useEffect(() => void (document.documentElement.dataset.square = String(square)), [square])
  useEffect(() => window.kulisse.window.onMaximized((maximized) => useUi.getState().set({ maximized })), [])
}

/** Nur der Schalter in Tune zaehlt, so gewollt: Windows hat Animationen hier aus, Tune soll sie trotzdem zeigen. */
export const useReduce = (): boolean => useLibrary((s) => s.settings.reduceMotion)

export function useNav(value: Nav): void {
  const latest = useRef(value)
  latest.current = value
  // Beim schnellen Zurueck wird die alte Ansicht wiederverwendet und muss sich neu anmelden
  const present = useIsPresent()
  useEffect(() => {
    if (!present) return
    const mine: Nav = { move: (by) => latest.current.move(by), open: () => latest.current.open(), key: (e) => latest.current.key?.(e) ?? false }
    nav.current = mine
    return () => {
      if (nav.current === mine) nav.current = undefined
    }
  }, [present])
}

export interface Load<T> { value?: T; error?: ErrorCode; retry(): void }

/** Laedt neu, sobald sich `key` aendert. `null` laedt nichts. */
export function useLoad<T>(key: string | null, load: () => Promise<Result<T>>): Load<T> {
  const [state, setState] = useState<{ key: string | null; value?: T; error?: ErrorCode }>({ key: null })
  const [round, setRound] = useState(0)
  const latest = useRef(load)
  latest.current = load
  useEffect(() => {
    if (key === null) return
    let live = true
    setState({ key })
    void latest.current().then((r) => live && setState(r.ok ? { key, value: r.value } : { key, error: r.code }))
    return () => {
      live = false
    }
  }, [key, round])
  const retry = useCallback(() => setRound((r) => r + 1), [])
  return state.key === key ? { value: state.value, error: state.error, retry } : { retry }
}

/** Ein Rasten des Mausrads ist ein Schritt, Touchpads sammeln kleine Wege. */
export function useWheel(step: (by: number) => void): (event: { deltaY: number }) => void {
  const sum = useRef(0)
  return ({ deltaY }) => {
    if (Math.sign(deltaY) !== Math.sign(sum.current)) sum.current = 0
    sum.current += deltaY
    const by = Math.trunc(sum.current / 60)
    if (by === 0) return
    sum.current = 0
    step(Math.sign(by))
  }
}
