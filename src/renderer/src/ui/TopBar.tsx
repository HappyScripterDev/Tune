import { ListMusic, Search, Settings } from 'lucide-react'
import { useT } from '../i18n'
import { tabs, useUi } from '../state/ui'
import { IconButton } from './Controls'
import { Logo } from './Logo'

export function TopBar() {
  const t = useT()
  const { tab, setTab, go } = useUi()
  const top = useUi((s) => s.routes.at(-1)!)
  const onStage = top.view === 'stage'
  return (
    <header className="chrome drag absolute inset-x-0 top-0 z-20 flex h-14 items-center">
      <Logo />
      {onStage && (
        <nav className="absolute left-1/2 flex -translate-x-1/2 items-center gap-1">
          {tabs.map((id) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}
              className={`press no-drag shadow-text relative rounded-full px-4 py-2 text-small ${tab === id ? 'font-semibold text-ink' : 'text-ink-2'}`}>
              {t[id]}{tab === id && <span className="absolute bottom-0 left-1/2 size-1 -translate-x-1/2 rounded-full bg-ink" />}
            </button>
          ))}
        </nav>
      )}
      <div className="absolute flex items-center" style={{ right: 152 }}>
        <IconButton label={t.search} on={top.view === 'search'} onClick={() => go({ view: 'search' })}><Search /></IconButton>
        <IconButton label={t.queue} on={top.view === 'list' && top.id === 'queue'} onClick={() => go({ view: 'list', id: 'queue' })}><ListMusic /></IconButton>
        <IconButton label={t.settings} on={top.view === 'settings'} onClick={() => go({ view: 'settings' })}><Settings /></IconButton>
      </div>
    </header>
  )
}
