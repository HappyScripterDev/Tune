import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useReduce } from '../hooks'
import { useT } from '../i18n'
import { usePlayer } from '../state/player'
import { type Dialog as DialogData, type Menu as MenuData, type MenuItem, useUi } from '../state/ui'

export function Toast() {
  const toast = useUi((s) => s.toast)
  const reduce = useReduce()
  const playing = usePlayer((s) => s.queue.index >= 0)
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => useUi.getState().set({ toast: null }), 3000 + toast.text.length * 45)
    return () => clearTimeout(timer)
  }, [toast])
  return (
    <div role="status" className={`pointer-events-none fixed left-9 z-50 w-72 ${playing ? 'bottom-[calc(var(--u)*116)]' : 'bottom-6'}`}>
      <AnimatePresence mode="popLayout">
        {toast && (
          <motion.p key={toast.id} initial={{ opacity: 0, transform: `translateY(${reduce ? 0 : 12}px)` }} animate={{ opacity: 1, transform: 'translateY(0px)' }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            className="w-fit rounded-[20px] bg-ink px-5 py-3 text-small font-medium text-ground">{toast.text}</motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

export function Menu() {
  const menu = useUi((s) => s.menu)
  return menu && <OpenMenu key={`${menu.x}-${menu.y}`} menu={menu} />
}
function OpenMenu({ menu }: { menu: MenuData }) {
  const t = useT()
  const box = useRef<HTMLDivElement>(null)
  const [sub, setSub] = useState<MenuItem>()
  const [at, setAt] = useState<CSSProperties>({ left: menu.x, top: menu.y })
  const items = sub?.items ?? menu.items
  const close = (): void => useUi.getState().set({ menu: null })
  useLayoutEffect(() => {
    const { offsetWidth: w, offsetHeight: h } = box.current!
    const left = Math.max(8, Math.min(menu.x, innerWidth - w - 8))
    const top = Math.max(8, Math.min(menu.y, innerHeight - h - 8))
    setAt({ left, top, '--origin': `${menu.x - left}px ${menu.y - top}px` } as CSSProperties)
  }, [menu, sub])
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    return () => before?.focus?.()
  }, [])
  useEffect(() => box.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus(), [sub])
  const key = (e: React.KeyboardEvent): void => {
    e.stopPropagation()
    const all = [...box.current!.querySelectorAll<HTMLElement>('[role=menuitem]')]
    const i = all.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') all[(i + 1) % all.length]?.focus()
    else if (e.key === 'ArrowUp') all[(i - 1 + all.length) % all.length]?.focus()
    else if (e.key === 'ArrowLeft' && sub) setSub(undefined)
    else if (e.key === 'ArrowRight') (document.activeElement as HTMLElement).dataset.sub && (document.activeElement as HTMLElement).click()
    else if (e.key === 'Escape') sub ? setSub(undefined) : close()
    else if (e.key === 'Tab') close()
    else return
    e.preventDefault()
  }
  return (
    <div className="fixed inset-0 z-40" onPointerDown={(e) => e.target === e.currentTarget && close()} onContextMenu={(e) => { e.preventDefault(); close() }}>
      <div ref={box} role="menu" onKeyDown={key} style={at} className="menu fixed max-h-[70vh] min-w-68 max-w-104 overflow-y-auto overscroll-contain rounded-[18px] bg-[rgb(28_30_35/0.97)] p-1.5 text-small shadow-[0_16px_48px_rgb(0_0_0/0.5)]">
        {sub && <button type="button" role="menuitem" className="menu-item flex w-full items-center gap-2 rounded-[12px] px-3 py-2 text-left text-ink-2" onClick={() => setSub(undefined)}><ChevronLeft size={15} />{t.back}</button>}
        {items.map((item, i) => (
          <button key={i} type="button" role="menuitem" aria-current={item.on || undefined} data-sub={item.items ? '1' : undefined} aria-haspopup={item.items ? 'menu' : undefined}
            className={`menu-item flex w-full items-center justify-between gap-3 rounded-[12px] px-3 py-2 text-left ${item.danger ? 'text-alert' : ''}`}
            onClick={() => { if (item.items) return setSub(item); close(); item.run() }}>
            <span className="truncate">{item.label}</span>{item.items && <ChevronRight size={15} className="shrink-0 text-ink-3" />}{item.on && <Check size={15} className="shrink-0" />}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Dialog() {
  const dialog = useUi((s) => s.dialog)
  return dialog && <OpenDialog dialog={dialog} />
}
function OpenDialog({ dialog }: { dialog: DialogData }) {
  const t = useT()
  const ref = useRef<HTMLDialogElement>(null)
  const [value, setValue] = useState(dialog.input?.value ?? '')
  useEffect(() => {
    ref.current!.showModal()
    ref.current!.querySelector('input')?.select()
  }, [])
  const close = (): void => useUi.getState().set({ dialog: null })
  const ok = !dialog.input || value.trim().length > 0
  return (
    <dialog ref={ref} onClose={close} onKeyDown={(e) => e.stopPropagation()} aria-labelledby="dialog-title" className="menu m-auto w-100 rounded-[28px] bg-[#1c1e23] p-6 text-ink [--origin:center] backdrop:bg-black/55">
      <form onSubmit={(e) => { e.preventDefault(); if (ok) { close(); dialog.run(value.trim()) } }}>
        <h2 id="dialog-title" className="text-[max(17px,calc(var(--u)*20))] font-semibold">{dialog.title}</h2>
        {dialog.detail && <p className="mt-2 text-small text-ink-2">{dialog.detail}</p>}
        {dialog.input && <input autoComplete="off" aria-label={dialog.input.label} maxLength={200} value={value} onChange={(e) => setValue(e.target.value)} className="mt-4 w-full border-b-2 border-ink bg-transparent py-2 text-meta outline-none" />}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-quiet press" onClick={close}>{t.cancel}</button>
          <button type="submit" disabled={!ok} className={`btn press ${dialog.danger ? 'bg-alert' : ''}`}>{dialog.confirm}</button>
        </div>
      </form>
    </dialog>
  )
}
