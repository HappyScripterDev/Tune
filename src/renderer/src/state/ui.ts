import { create } from 'zustand'

export type Tab = 'home' | 'playlists' | 'albums' | 'files'
export const tabs: Tab[] = ['home', 'playlists', 'albums', 'files']

export type Route =
  | { view: 'stage' }
  | { view: 'list'; id: string; title?: string; cover?: string }
  | { view: 'search' }
  | { view: 'now'; lyrics: boolean; karaoke?: boolean }
  | { view: 'recap'; year: number }
  | { view: 'import'; url?: string }
  | { view: 'settings' }

export interface MenuItem { label: string; run(): void; /** Marks the current choice */ on?: boolean; items?: MenuItem[]; danger?: boolean }
export interface Menu { x: number; y: number; items: MenuItem[] }
export interface Dialog { title: string; detail?: string; input?: { label: string; value: string }; confirm: string; danger?: boolean; run(value: string): void }

interface Ui {
  tab: Tab
  routes: Route[]
  toast: { id: number; text: string } | null
  menu: Menu | null
  dialog: Dialog | null
  /** Remembered selection per view, so going back lands in the same place */
  selected: Record<string, number>
  hoverCover: string | undefined
  fullscreen: boolean
  visible: boolean
  maximized: boolean
  /** Sound panel open */
  sound: boolean
  go(route: Route): void
  back(): void
  setTab(tab: Tab): void
  say(text: string): void
  select(view: string, index: number): void
  set(patch: Partial<Pick<Ui, 'menu' | 'dialog' | 'hoverCover' | 'fullscreen' | 'visible' | 'toast' | 'maximized' | 'sound'>>): void
}

let toastId = 0
const same = (a: Route | undefined, b: Route): boolean => JSON.stringify(a) === JSON.stringify(b)

export const useUi = create<Ui>()((set, get) => ({
  tab: 'home', routes: [{ view: 'stage' }], toast: null, menu: null, dialog: null, selected: {}, hoverCover: undefined, fullscreen: false, visible: true, maximized: false, sound: false,
  go: (route) => set((s) => {
    const top = s.routes.at(-1)
    if (same(top, route)) return s
    // Switching lyrics or a new link is not a new step back
    const base = top?.view === route.view && (route.view === 'now' || route.view === 'import') ? s.routes.slice(0, -1) : s.routes
    return { routes: [...base, route].slice(-30), menu: null }
  }),
  back: () => {
    const { routes, fullscreen } = get()
    if (fullscreen) window.kulisse.window.setFullscreen(false)
    if (routes.length > 1) set({ routes: routes.slice(0, -1), menu: null })
  },
  setTab: (tab) => set({ tab, routes: [{ view: 'stage' }], menu: null }),
  say: (text) => set({ toast: { id: ++toastId, text } }),
  select: (view, index) => set((s) => ({ selected: { ...s.selected, [view]: index } })),
  set: (patch) => set(patch),
}))

/** The visible view registers here what arrows and Enter do. */
export interface Nav { move(by: number): void; open(): void; key?(event: KeyboardEvent): boolean }
export const isMenuKey = (e: KeyboardEvent): boolean => e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')
export const nav: { current: Nav | undefined } = { current: undefined }
