import { CornerDownLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useT } from '../i18n'
import { nav, useUi } from '../state/ui'

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="num grid h-6 min-w-8 place-items-center rounded-full border-[1.5px] border-current px-2 text-[max(13px,calc(var(--u)*13))] leading-none">{children}</kbd>
)

/** Rechts unten: zeigt die Tasten und ist zugleich anklickbar. */
export function Hints({ action }: { action?: string }) {
  const t = useT()
  const canBack = useUi((s) => s.routes.length > 1)
  const back = useUi((s) => s.back)
  return (
    <div className="chrome absolute right-9 bottom-6 flex flex-col items-end gap-2 font-mono text-[max(13px,calc(var(--u)*18))] font-bold tracking-[-0.03em]">
      {action && <button type="button" className="press shadow-text flex items-center gap-3 rounded-full px-2" onClick={() => nav.current?.open()}>{action}<Key><CornerDownLeft className="size-[1.25em]" strokeWidth={2.75} aria-hidden /></Key></button>}
      {canBack && <button type="button" className="press shadow-text flex items-center gap-3 rounded-full px-2" onClick={back}>{t.back}<Key>Esc</Key></button>}
    </div>
  )
}
