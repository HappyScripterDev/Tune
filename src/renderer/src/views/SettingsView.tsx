import { X } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { addFolder, openBackup, saveBackup } from '../actions'
import { useDiscord } from '../discord'
import { useNav } from '../hooks'
import { useT } from '../i18n'
import { useAccount } from '../state/account'
import { useLibrary } from '../state/library'
import { usePlayer } from '../state/player'
import { useUi } from '../state/ui'
import { useUpdate } from '../state/updates'
import { IconButton } from '../ui/Controls'
import { Hints } from '../ui/Hints'

const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-8 py-3.5">
    <div className="min-w-0"><p className="text-meta font-medium">{label}</p>{hint && <p className="text-small text-ink-2">{hint}</p>}</div>
    <div className="flex shrink-0 flex-wrap justify-end gap-2">{children}</div>
  </div>
)
const Choice = ({ on, children, onClick }: { on: boolean; children: string; onClick(): void }) => (
  <button type="button" aria-pressed={on} className={`btn press ${on ? '' : 'btn-quiet'}`} onClick={onClick}>{children}</button>
)

const OnOff = ({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange(on: boolean): void }) => {
  const t = useT()
  return <Row label={label} hint={hint}><Choice on={on} onClick={() => onChange(true)}>{t.on}</Choice><Choice on={!on} onClick={() => onChange(false)}>{t.off}</Choice></Row>
}

/** Discord verlangt fuer den Status eine eigene Anwendung. Die ID ist nicht geheim. */
function DiscordSetup() {
  const t = useT()
  const { discordId } = useLibrary((s) => s.settings)
  const state = useDiscord((s) => s.state)
  const [value, setValue] = useState(discordId)
  const wrong = value !== '' && !/^\d{17,20}$/.test(value)
  return (
    <div className="mb-2 rounded-[22px] bg-[rgb(244_241_234/0.07)] px-4 py-3.5 text-small">
      <p className="text-ink-2">{t.discordHow}</p>
      <div className="mt-3 flex items-center gap-4">
        <input type="text" inputMode="numeric" autoComplete="off" spellCheck={false} maxLength={20} aria-label={t.discordId} aria-invalid={wrong} placeholder={t.discordId} value={value}
          onChange={(e) => { const id = e.target.value.trim(); setValue(id); useLibrary.getState().set({ discordId: /^\d{17,20}$/.test(id) ? id : '' }) }} className="num min-w-0 flex-1 border-b-2 border-ink bg-transparent py-1.5 outline-none placeholder:text-ink-3" />
        <button type="button" className="btn btn-quiet press" onClick={() => window.open('https://discord.com/developers/applications')}>{t.discordOpen}</button>
      </div>
      <p role="status" className={`mt-2.5 ${wrong || state === 'bad-id' ? 'text-alert' : 'text-ink-2'}`}>{wrong ? t.discordWrong : t.discordStates[state]}</p>
    </div>
  )
}

export function SettingsView() {
  const t = useT()
  const settings = useLibrary((s) => s.settings)
  const set = useLibrary((s) => s.set)
  const playing = usePlayer((s) => s.queue.index >= 0)
  useNav({ move: (by) => document.querySelector('#settings')?.scrollBy({ top: by * 80 }), open: () => (document.activeElement as HTMLElement | null)?.click() })
  const { name, email } = useAccount()
  const current = useUpdate((s) => s.current)
  const look = async (): Promise<void> => {
    const r = await window.kulisse.update.check()
    useUi.getState().say(!r.ok || !r.value ? t.updateOffline : useUpdate.getState().next ? t.updateReady : t.updateNone)
  }
  const image = async (): Promise<void> => {
    const r = await window.kulisse.wallpaper.choose()
    // Erst aus, dann an: so laedt auch ein ausgetauschtes Bild neu
    if (r.ok && r.value) { set({ wallpaper: false }); requestAnimationFrame(() => set({ wallpaper: true })) }
  }
  const keys: [string, string][] = [
    ['↑ ↓', t.keyBrowse], ['Enter', `${t.open}, ${t.play}`], ['Esc', t.keyBack], [t.keySpace, t.keyPause], ['← →', t.keySeek], [`${t.keyCtrl} K`, t.search], [`${t.keyCtrl} F`, t.filter],
    [`${t.keyCtrl} 1–4`, t.keyTabs], ['K', t.sound], ['F', `${t.fullscreen}, ${t.lyrics}`], ['L', t.karaoke], ['Alt ↑ ↓', t.keyMove], [t.keyEntf, t.keyRemove],
  ]
  return (
    <div className="absolute inset-0">
      <div id="settings" className={`absolute top-16 left-1/2 w-[calc(var(--u)*700)] -translate-x-1/2 overflow-y-auto pr-4 ${playing ? 'bottom-34' : 'bottom-6'}`}>
        <h1 className="shadow-text mb-4 text-name font-medium tracking-[-0.02em]">{t.settings}</h1>
        <Row label={name} hint={email}><button type="button" className="btn btn-quiet press" onClick={() => void window.kulisse.account.logout()}>{t.logout}</button></Row>
        <Row label={t.language}><Choice on={settings.language === 'de'} onClick={() => set({ language: 'de' })}>Deutsch</Choice><Choice on={settings.language === 'en'} onClick={() => set({ language: 'en' })}>English</Choice></Row>
        <Row label={t.background}>
          <Choice on={!settings.wallpaper} onClick={() => { void window.kulisse.wallpaper.clear(); set({ wallpaper: false }) }}>{t.backgroundCover}</Choice>
          <Choice on={settings.wallpaper} onClick={() => void image()}>{settings.wallpaper ? t.backgroundImage : t.chooseImage}</Choice>
        </Row>
        <OnOff label={t.reduceMotion} hint={t.reduceMotionHint} on={settings.reduceMotion} onChange={(reduceMotion) => set({ reduceMotion })} />
        <OnOff label={t.level} hint={t.levelHint} on={settings.level} onChange={(level) => set({ level })} />
        <OnOff label={t.endless} hint={t.endlessHint} on={settings.endless} onChange={(endless) => set({ endless })} />
        <OnOff label={t.barSetting} hint={t.barHint} on={settings.bar} onChange={(bar) => set({ bar })} />
        {settings.bar && <OnOff label={t.barLyrics} hint={t.barLyricsHint} on={settings.barLyrics} onChange={(barLyrics) => set({ barLyrics })} />}
        <OnOff label={t.discord} hint={t.discordHint} on={settings.discord} onChange={(discord) => set({ discord })} />
        {settings.discord && <DiscordSetup />}
        <Row label={t.backup} hint={t.backupHint}><button type="button" className="btn btn-quiet press" onClick={() => void saveBackup()}>{t.backupAll}</button><button type="button" className="btn btn-quiet press" onClick={() => void openBackup()}>{t.backupOpen}</button></Row>
        <Row label={t.folders} hint={t.addFolderHint}><button type="button" className="btn btn-quiet press" onClick={() => void addFolder()}>{t.addFolder}</button></Row>
        {settings.folders.map((f) => (
          <div key={f} className="flex items-center justify-between gap-4 text-small text-ink-2"><span className="truncate select-text">{f}</span><IconButton label={`${t.remove}: ${f}`} onClick={() => set({ folders: settings.folders.filter((x) => x !== f) })}><X /></IconButton></div>
        ))}
        <Row label={t.version(current)} hint={t.versionHint}><button type="button" className="btn btn-quiet press" onClick={() => void look()}>{t.updateCheck}</button></Row>
        <h2 className="mt-7 mb-3 text-meta font-medium">{t.shortcuts}</h2>
        <dl className="grid grid-cols-[auto_1fr_auto_1fr] items-baseline gap-x-5 gap-y-2.5 pb-6 text-small text-ink-2">
          {keys.map(([k, what]) => <div key={k} className="contents"><dt className="num text-tiny text-ink">{k}</dt><dd>{what}</dd></div>)}
        </dl>
      </div>
      <Hints />
    </div>
  )
}
