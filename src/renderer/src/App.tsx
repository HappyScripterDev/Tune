import { motion, AnimatePresence, useIsPresent } from 'framer-motion'
import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react'
import { pasteLink } from './actions'
import { useFrame, useReduce, useScale } from './hooks'
import { usePlayer } from './state/player'
import { nav, type Route, tabs, useUi } from './state/ui'
import { Background } from './ui/Background'
import { Dialog, Menu, Toast } from './ui/Layers'
import { MiniPlayer } from './ui/MiniPlayer'
import { Cinema } from './ui/Cinema'
import { SoundPanel } from './ui/SoundPanel'
import { TopBar } from './ui/TopBar'
import { UpdateBanner } from './ui/UpdateBanner'
import { WindowButtons } from './ui/WindowButtons'
import { ImportView } from './views/ImportView'
import { ListView } from './views/ListView'
import { Karaoke, NowView } from './views/NowView'
import { RecapView } from './views/RecapView'
import { SearchView } from './views/SearchView'
import { SettingsView } from './views/SettingsView'
import { Stage } from './views/Stage'

const show = (route: Route): ReactNode => {
  switch (route.view) {
    case 'stage': return <Stage />
    case 'list': return <ListView id={route.id} hint={route} />
    case 'search': return <SearchView />
    case 'now': return route.karaoke ? <Karaoke /> : <NowView lyrics={route.lyrics} />
    case 'recap': return <RecapView year={route.year} />
    case 'import': return <ImportView url={route.url} />
    case 'settings': return <SettingsView />
  }
}

/** Schaerfe ziehen wie bei einer Kamera: das Alte verschwimmt, das Neue wird scharf. */
const FOCUS = {
  initial: { opacity: 0, filter: 'blur(14px)' },
  animate: { opacity: 1, filter: 'blur(0px)', transition: { duration: 0.3, delay: 0.05, ease: [0.23, 1, 0.32, 1] as const }, transitionEnd: { filter: 'none' } },
  exit: { opacity: 0, filter: 'blur(10px)', transition: { duration: 0.15 } },
}
const CUT = { initial: { opacity: 0 }, animate: { opacity: 1, transition: { duration: 0.16 } }, exit: { opacity: 0, transition: { duration: 0.12 } } }

let heroAt: DOMRect | undefined
/** Blendet Ansichten ueber und laesst das grosse Cover von seinem alten an seinen neuen Platz wandern. */
function Scene({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReduce()
  const present = useIsPresent()
  useLayoutEffect(() => {
    if (present) {
      const hero = ref.current!.querySelector<HTMLElement>('[data-hero]')
      const from = heroAt
      heroAt = undefined
      if (hero) hero.style.visibility = ''
      if (!hero || !from || reduce) return
      const to = hero.getBoundingClientRect()
      const move = hero.animate(
        [{ transformOrigin: '0 0', transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width})` }, { transformOrigin: '0 0', transform: 'none' }],
        { duration: 280, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' })
      return () => move.cancel()
    }
    const old = ref.current!.querySelector<HTMLElement>('[data-hero]')
    if (old) old.style.visibility = 'hidden'
  }, [present, reduce])
  return <motion.div ref={ref} inert={!present} className="absolute inset-0" {...(reduce ? CUT : FOCUS)}>{children}</motion.div>
}

/** Vor dem Wechsel merken, wo das Cover steht. Im DOM ist noch die alte Ansicht. */
useUi.subscribe((now, before) => {
  if (now.routes !== before.routes) heroAt = [...document.querySelectorAll('[data-hero]')].at(-1)?.getBoundingClientRect()
})

/** Nach einem Mausklick soll Enter wieder die Auswahl oeffnen, nicht den zuletzt geklickten Knopf. */
function releaseFocus(e: MouseEvent): void {
  const button = (e.target as HTMLElement).closest('button')
  if (e.detail === 0 || !button || button !== document.activeElement) return
  button.blur()
  document.querySelector<HTMLElement>('main > div:not([inert]) [role=grid]')?.focus({ preventScroll: true })
}

function onKey(e: KeyboardEvent): void {
  const ui = useUi.getState()
  if (ui.menu && e.key === 'Escape') return ui.set({ menu: null })
  if (ui.menu || ui.dialog) return
  if (ui.sound && e.key === 'Escape') return ui.set({ sound: false })
  const el = e.target as HTMLElement
  const typing = el instanceof HTMLInputElement && el.type === 'text'
  const slider = el instanceof HTMLInputElement && el.type === 'range'
  const p = usePlayer.getState()
  const key = e.key
  const done = (run: () => void): void => {
    e.preventDefault()
    run()
  }
  if (key === 'Escape') return done(ui.back)
  if (e.ctrlKey && key.toLowerCase() === 'k') return done(() => {
    const field = document.querySelector<HTMLInputElement>('main > div:not([inert]) input[type=text]')
    if (ui.routes.at(-1)?.view === 'search') field?.select()
    else ui.go({ view: 'search' })
  })
  const tab = e.ctrlKey ? tabs[Number(key) - 1] : undefined
  if (tab) return done(() => ui.setTab(tab))
  if (typing) return
  if (nav.current?.key?.(e)) return e.preventDefault()
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (slider && key.startsWith('Arrow')) return
  if (key === 'ArrowDown') return done(() => nav.current?.move(1))
  if (key === 'ArrowUp') return done(() => nav.current?.move(-1))
  if (key === 'Enter' && !(el instanceof HTMLButtonElement)) return done(() => nav.current?.open())
  if (key === 'Backspace') return done(ui.back)
  if (key === ' ' && !(el instanceof HTMLButtonElement && el.matches(':focus-visible'))) return done(p.toggle)
  if (key === 'ArrowRight') return done(() => p.seek(Math.min(p.duration, p.time + 10)))
  if (key === 'ArrowLeft') return done(() => p.seek(Math.max(0, p.time - 10)))
  if (key.toLowerCase() === 'k') return done(() => ui.set({ sound: !ui.sound }))
  if (key.toLowerCase() === 'l') return done(() => {
    const top = ui.routes.at(-1)!
    ui.go({ view: 'now', lyrics: true, karaoke: !(top.view === 'now' && top.karaoke) })
  })
  if (key.toLowerCase() === 'f') return done(() => {
    const on = !ui.fullscreen
    window.kulisse.window.setFullscreen(on)
    const top = ui.routes.at(-1)!
    if (on && !(top.view === 'now' && top.karaoke)) ui.go({ view: 'now', lyrics: true })
  })
}

export function App() {
  useScale()
  useFrame()
  const reduce = useReduce()
  const route = useUi((s) => s.routes.at(-1)!)
  const fullscreen = useUi((s) => s.fullscreen)
  useEffect(() => void (document.documentElement.dataset.reduce = String(reduce)), [reduce])
  useEffect(() => {
    const off = [
      window.kulisse.window.onFullscreen((fullscreen) => useUi.getState().set({ fullscreen })),
      window.kulisse.window.onVisible((visible) => useUi.getState().set({ visible })),
    ]
    addEventListener('keydown', onKey)
    addEventListener('click', releaseFocus)
    document.addEventListener('paste', pasteLink)
    return () => {
      off.forEach((f) => f())
      removeEventListener('keydown', onKey)
      removeEventListener('click', releaseFocus)
      document.removeEventListener('paste', pasteLink)
    }
  }, [])
  const id = route.view === 'list' ? `list:${route.id}` : route.view === 'now' ? `now:${route.karaoke ? 'karaoke' : route.lyrics}` : route.view === 'import' ? `import:${route.url ?? ''}` : route.view
  return (
    <>
      <Background />
      <main className="fixed inset-0">
        <AnimatePresence initial={false}><Scene key={id}>{show(route)}</Scene></AnimatePresence>
        {route.view !== 'now' && <MiniPlayer />}
        {!fullscreen && <TopBar />}
      </main>
      <Cinema /><SoundPanel />
      {!fullscreen && <><UpdateBanner /><WindowButtons /></>}
      <Toast /><Menu /><Dialog />
    </>
  )
}
