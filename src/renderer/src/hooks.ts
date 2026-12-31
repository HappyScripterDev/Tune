import type { ErrorCode, Result, Size } from '@shared/types'
import { useIsPresent } from 'framer-motion'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLibrary } from './state/library'
import { type Nav, nav, useUi } from './state/ui'

const FACTOR: Record<Size, number> = { small: 0.86, normal: 1, large: 1.12 }

/** Stage unit: 1 at 1280 x 720, times the chosen interface size */
export function useScale(): { u: number; height: number } {
  const factor = FACTOR[useLibrary((s) => s.settings.size)]
  const read = () => ({ fit: Math.min(innerHeight / 720, innerWidth / 1280), height: innerHeight })
  const [{ fit, height }, setSize] = useState(read)
  const u = Math.min(1.5 * factor, Math.max(0.85, fit * factor))
  useEffect(() => {
    const on = (): void => setSize(read())
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
  useLayoutEffect(() => document.documentElement.style.setProperty('--u', `${u}px`), [u])
  return { u, height }
}

/** Shape and language of the window, also before sign-in */
export function useFrame(): void {
  const square = useUi((s) => s.maximized || s.fullscreen)
  const language = useLibrary((s) => s.settings.language)
  useEffect(() => void (document.documentElement.lang = language), [language])
  useEffect(() => void (document.documentElement.dataset.square = String(square)), [square])
  useEffect(() => window.kulisse.window.onMaximized((maximized) => useUi.getState().set({ maximized })), [])
}

/** Only Tune's own switch counts, on purpose: people who turn off system animations still get to choose here. */
export const useReduce = (): boolean => useLibrary((s) => s.settings.reduceMotion)

export function useNav(value: Nav): void {
  const latest = useRef(value)
  latest.current = value
  // Going back quickly reuses the old view, which then has to register again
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

/** Loads again as soon as `key` changes. `null` loads nothing. */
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

/** One notch of the wheel is one step, touchpads add up small distances. */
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
