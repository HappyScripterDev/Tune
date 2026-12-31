import { useT } from '../i18n'
import { useUi } from '../state/ui'

const Icon = ({ d }: { d: string }) => <svg aria-hidden viewBox="0 0 10 10" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="1.1"><path d={d} /></svg>

/** Own window buttons, because the frameless window has none from the system */
export function WindowButtons() {
  const t = useT()
  const maximized = useUi((s) => s.maximized)
  const { minimize, toggleMaximize, close } = window.kulisse.window
  return (
    <div className="chrome no-drag fixed top-0 right-0 z-50 flex pt-1.5 pr-2.5">
      <button type="button" tabIndex={-1} className="win" aria-label={t.minimize} title={t.minimize} onClick={minimize}><Icon d="M0 5h10" /></button>
      <button type="button" tabIndex={-1} className="win" aria-label={maximized ? t.restore : t.maximize} title={maximized ? t.restore : t.maximize} onClick={toggleMaximize}><Icon d={maximized ? 'M.6 2.6h6.8v6.8H.6zM2.6 2.6V.6h6.8v6.8h-2' : 'M.6.6h8.8v8.8H.6z'} /></button>
      <button type="button" tabIndex={-1} className="win win-close" aria-label={t.closeWindow} title={t.closeWindow} onClick={close}><Icon d="M.5.5l9 9M9.5.5l-9 9" /></button>
    </div>
  )
}
