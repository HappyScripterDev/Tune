import { useT } from '../i18n'
import { useUi } from '../state/ui'

const Icon = ({ d }: { d: string }) => <svg aria-hidden viewBox="0 0 14 14" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>

/** Own window buttons, because the frameless window has none from the system */
export function WindowButtons() {
  const t = useT()
  const maximized = useUi((s) => s.maximized)
  const { minimize, toggleMaximize, close } = window.kulisse.window
  return (
    <div className="chrome no-drag fixed top-0 right-0 z-50 flex gap-1.5 pt-[13px] pr-2.5">
      <button type="button" tabIndex={-1} className="win" aria-label={t.minimize} title={t.minimize} onClick={minimize}><Icon d="M1.5 7h11" /></button>
      <button type="button" tabIndex={-1} className="win" aria-label={maximized ? t.restore : t.maximize} title={maximized ? t.restore : t.maximize} onClick={toggleMaximize}><Icon d={maximized ? 'M3 4.5h5A1.5 1.5 0 0 1 9.5 6v5A1.5 1.5 0 0 1 8 12.5H3A1.5 1.5 0 0 1 1.5 11V6A1.5 1.5 0 0 1 3 4.5zM5 1.5h5.5a2 2 0 0 1 2 2V9' : 'M4 1.5h6A2.5 2.5 0 0 1 12.5 4v6A2.5 2.5 0 0 1 10 12.5H4A2.5 2.5 0 0 1 1.5 10V4A2.5 2.5 0 0 1 4 1.5z'} /></button>
      <button type="button" tabIndex={-1} className="win win-close" aria-label={t.closeWindow} title={t.closeWindow} onClick={close}><Icon d="M2 2l10 10M12 2L2 12" /></button>
    </div>
  )
}
