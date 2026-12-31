import { BLEND_MODES, BLEND_SECONDS } from '@shared/blend'
import { PASSWORD } from '@shared/account'
import type { ErrorCode, Output, Size } from '@shared/types'
import { GLOWS, LYRICS_SHIFT, SIZES } from '@shared/validate'
import { CassetteTape, ChevronDown, FolderOpen, Info, Keyboard, type LucideIcon, MicVocal, Minus, Palette, PictureInPicture2, Play, Plus, SlidersHorizontal, UserRound, Users, X } from 'lucide-react'
import { type FormEvent, type MouseEvent, type ReactNode, useEffect, useState } from 'react'
import { addFolder, openBackup, saveBackup } from '../actions'
import { discordApp, useDiscord } from '../discord'
import { findOutput, outputs } from '../sound/engine'
import { useNav } from '../hooks'
import { errorText, type Texts, useT } from '../i18n'
import { useAccount } from '../state/account'
import { useLibrary } from '../state/library'
import { mixAgain, useMixing } from '../state/mixes'
import { usePlayer } from '../state/player'
import { useUi } from '../state/ui'
import { useUpdate } from '../state/updates'
import { IconButton } from '../ui/Controls'
import { Hints } from '../ui/Hints'

const REPO = 'https://github.com/HappyScripterDev/Tune'

const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-8 py-3">
    <div className="min-w-0"><p className="text-meta font-medium">{label}</p>{hint && <p className="text-small text-ink-2">{hint}</p>}</div>
    <div className="flex shrink-0 flex-wrap justify-end gap-2">{children}</div>
  </div>
)
const Toggle = ({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange(on: boolean): void }) => (
  <button type="button" role="switch" aria-checked={on} className="flex w-full items-center justify-between gap-8 rounded-[18px] py-3 text-left" onClick={() => onChange(!on)}>
    <span className="min-w-0"><span className="block text-meta font-medium">{label}</span>{hint && <span className="block text-small text-ink-2">{hint}</span>}</span>
    <span aria-hidden className="switch" data-on={on} />
  </button>
)
function Choices<T extends string>({ label, hint, value, options, names, onChange }: { label: string; hint?: string; value: T; options: readonly T[] | T[]; names: Record<T, string>; onChange(value: T): void }): ReactNode {
  return (
    <Row label={label} hint={hint}>
      <div role="group" aria-label={label} className="flex flex-wrap justify-end gap-2">
        {options.map((o) => <button key={o} type="button" aria-pressed={o === value} className={`btn press ${o === value ? '' : 'btn-quiet'}`} onClick={() => onChange(o)}>{names[o]}</button>)}
      </div>
    </Row>
  )
}
const Action = ({ children, onClick, disabled }: { children: string; onClick(): void; disabled?: boolean }) => <button type="button" disabled={disabled} className="btn btn-quiet press" onClick={onClick}>{children}</button>

/** Number with minus and plus. `step` also decides how values are rounded. */
function Stepper({ label, hint, value, text, min, max, step, onChange }: { label: string; hint?: string; value: number; text: string; min: number; max: number; step: number; onChange(value: number): void }) {
  const t = useT()
  const go = (by: number): void => onChange(Math.min(max, Math.max(min, Math.round((value + by * step) / step) * step)))
  return (
    <Row label={label} hint={hint}>
      <div className="flex items-center gap-1">
        <IconButton label={`${label}: ${t.less}`} disabled={value <= min} onClick={() => go(-1)}><Minus /></IconButton>
        <output className="num min-w-20 text-center text-small">{text}</output>
        <IconButton label={`${label}: ${t.more2}`} disabled={value >= max} onClick={() => go(1)}><Plus /></IconButton>
      </div>
    </Row>
  )
}

function Account({ t }: { t: Texts }) {
  const { name, email } = useAccount()
  const [open, setOpen] = useState(false)
  const [old, setOld] = useState('')
  const [next, setNext] = useState('')
  const [problem, setProblem] = useState<ErrorCode | null>(null)
  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const r = await window.kulisse.account.password(old, next)
    if (!r.ok) return setProblem(r.code)
    setOpen(false)
    setOld('')
    setNext('')
    useUi.getState().say(t.passwordChanged)
  }
  const field = (id: string, label: string, value: string, set: (v: string) => void, complete: 'current-password' | 'new-password') => (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1.5 ml-5 block text-small text-ink-2">{label}</label>
      <div className="field"><input id={id} type="password" autoComplete={complete} maxLength={PASSWORD.max} aria-describedby="password-note" value={value} onChange={(e) => { set(e.target.value); setProblem(null) }} className="min-w-0 flex-1 bg-transparent text-meta outline-none" /></div>
    </div>
  )
  return (
    <>
      <Row label={name} hint={email}><Action onClick={() => void window.kulisse.account.logout()}>{t.logout}</Action></Row>
      <Row label={t.accountPassword} hint={t.accountLocal}><Action onClick={() => { setOpen(!open); setProblem(null) }}>{open ? t.cancel : t.passwordChange}</Action></Row>
      {open && (
        <form onSubmit={(e) => void submit(e)} className="mb-2">
          <div className="flex gap-4">{field('password-old', t.passwordOld, old, setOld, 'current-password')}{field('password-new', t.passwordNew, next, setNext, 'new-password')}</div>
          <div className="mt-3 flex items-center justify-between gap-4">
            <p id="password-note" role={problem ? 'alert' : undefined} className={`ml-5 text-small ${problem ? 'text-alert' : 'text-ink-2'}`}>{problem ? errorText(problem) : t.passwordHint}</p>
            <button type="submit" disabled={!old || !next} className="btn press">{t.save}</button>
          </div>
        </form>
      )}
    </>
  )
}

function General({ t }: { t: Texts }) {
  const { language, resume, tray } = useLibrary((s) => s.settings)
  const set = useLibrary((s) => s.set)
  const [autostart, setAutostart] = useState<boolean | null>(null)
  useEffect(() => void window.kulisse.system.autostart().then((r) => r.ok && setAutostart(r.value)), [])
  return (
    <>
      <Choices label={t.language} value={language} options={['de', 'en']} names={{ de: 'Deutsch', en: 'English' }} onChange={(language) => set({ language })} />
      {autostart !== null && <Toggle label={t.autostart} hint={t.autostartHint} on={autostart} onChange={(on) => { setAutostart(on); void window.kulisse.system.setAutostart(on) }} />}
      <Toggle label={t.tray} hint={t.trayHint} on={tray} onChange={(tray) => set({ tray })} />
      <Toggle label={t.resume} hint={t.resumeHint} on={resume} onChange={(resume) => set({ resume })} />
    </>
  )
}

function Look({ t }: { t: Texts }) {
  const { wallpaper, size, glow, beams, reduceMotion } = useLibrary((s) => s.settings)
  const set = useLibrary((s) => s.set)
  const image = async (): Promise<void> => {
    const r = await window.kulisse.wallpaper.choose()
    // Off first, then on: this way a replaced image reloads too
    if (r.ok && r.value) { set({ wallpaper: false }); requestAnimationFrame(() => set({ wallpaper: true })) }
  }
  return (
    <>
      <Row label={t.background}>
        <button type="button" aria-pressed={!wallpaper} className={`btn press ${wallpaper ? 'btn-quiet' : ''}`} onClick={() => { void window.kulisse.wallpaper.clear(); set({ wallpaper: false }) }}>{t.backgroundCover}</button>
        <button type="button" aria-pressed={wallpaper} className={`btn press ${wallpaper ? '' : 'btn-quiet'}`} onClick={() => void image()}>{wallpaper ? t.backgroundImage : t.chooseImage}</button>
      </Row>
      {!wallpaper && <Choices label={t.glow} value={glow} options={GLOWS} names={t.glows} onChange={(glow) => set({ glow })} />}
      <Toggle label={t.beams} hint={reduceMotion ? t.beamsOff : t.beamsHint} on={beams && !reduceMotion} onChange={(beams) => set({ beams, ...(beams ? { reduceMotion: false } : {}) })} />
      <Choices label={t.size} hint={t.sizeHint} value={size} options={SIZES} names={t.sizes} onChange={(size) => set({ size })} />
      <Toggle label={t.reduceMotion} hint={t.reduceMotionHint} on={reduceMotion} onChange={(reduceMotion) => set({ reduceMotion })} />
    </>
  )
}

function OutputRow({ t }: { t: Texts }) {
  const { output } = useLibrary((s) => s.settings)
  const [list, setList] = useState<Output[]>()
  useEffect(() => {
    const load = (): void => void outputs().then(setList)
    load()
    navigator.mediaDevices.addEventListener('devicechange', load)
    return () => navigator.mediaDevices.removeEventListener('devicechange', load)
  }, [])
  const found = findOutput(list ?? [], output)
  const set = (output: Output | null): void => useLibrary.getState().set({ output })
  const choose = (e: MouseEvent<HTMLButtonElement>): void => {
    const r = e.currentTarget.getBoundingClientRect()
    useUi.getState().set({ menu: { x: r.left, y: r.bottom + 8, items: [
      { label: t.outputSystem, on: !output, run: () => set(null) }, ...(list ?? []).map((d) => ({ label: d.label, on: d.id === found?.id, run: () => set(d) })),
    ] } })
  }
  return (
    <Row label={t.output} hint={output && list && !found ? t.outputGone(output.label) : t.outputHint}>
      <button type="button" aria-haspopup="menu" className="btn btn-quiet press max-w-80" onClick={choose}><span className="truncate">{output?.label ?? t.outputSystem}</span><ChevronDown className="shrink-0" /></button>
    </Row>
  )
}

function Playback({ t }: { t: Texts }) {
  const { level, endless, blend } = useLibrary((s) => s.settings)
  const set = useLibrary((s) => s.set)
  return (
    <>
      <OutputRow t={t} />
      <Toggle label={t.endless} hint={t.endlessHint} on={endless} onChange={(endless) => set({ endless })} />
      <Toggle label={t.level} hint={t.levelHint} on={level} onChange={(level) => set({ level })} />
      <Choices label={t.blend} hint={t.blendHints[blend.mode]} value={blend.mode} options={BLEND_MODES} names={t.blends} onChange={(mode) => set({ blend: { ...blend, mode } })} />
      {blend.mode !== 'off' && <Stepper label={t.blendLength} value={blend.seconds} text={`${blend.seconds} s`} min={BLEND_SECONDS.min} max={BLEND_SECONDS.max} step={1} onChange={(seconds) => set({ blend: { ...blend, seconds } })} />}
      <Row label={t.sound} hint={t.soundHint}><Action onClick={() => useUi.getState().set({ sound: true })}>{t.open}</Action></Row>
    </>
  )
}

function LyricsPart({ t }: { t: Texts }) {
  const { lyricsSize, lyricsShift } = useLibrary((s) => s.settings)
  const set = useLibrary((s) => s.set)
  return (
    <>
      <Choices<Size> label={t.lyricsSize} value={lyricsSize} options={SIZES} names={t.sizes} onChange={(lyricsSize) => set({ lyricsSize })} />
      <Stepper label={t.lyricsShift} hint={t.lyricsShiftHint} value={lyricsShift} text={`${lyricsShift > 0 ? '+' : ''}${lyricsShift.toFixed(2)} s`} min={-LYRICS_SHIFT} max={LYRICS_SHIFT} step={0.25} onChange={(lyricsShift) => set({ lyricsShift })} />
    </>
  )
}

function MiniBar({ t }: { t: Texts }) {
  const { bar, barLyrics } = useLibrary((s) => s.settings)
  const set = useLibrary((s) => s.set)
  return (
    <>
      <Toggle label={t.barSetting} hint={t.barHint} on={bar} onChange={(bar) => set({ bar })} />
      {bar && <Toggle label={t.barLyrics} hint={t.barLyricsHint} on={barLyrics} onChange={(barLyrics) => set({ barLyrics })} />}
      {bar && <Row label={t.barPlace} hint={t.barPlaceHint}><Action onClick={() => void window.kulisse.bar.reset().then((r) => r.ok && useUi.getState().say(t.barPlaced))}>{t.reset}</Action></Row>}
    </>
  )
}

function Mixtapes({ t }: { t: Texts }) {
  const { mixes } = useLibrary((s) => s.settings)
  const busy = useMixing((s) => s.busy)
  const { say } = useUi.getState()
  return (
    <>
      <Toggle label={t.mixes} hint={t.mixesHint} on={mixes} onChange={(on) => {
        useLibrary.getState().set({ mixes: on })
        if (!on) useLibrary.setState({ mixes: { day: '', items: [] } })
      }} />
      {mixes && <Row label={t.mixAgain} hint={t.mixAgainHint}><Action disabled={busy} onClick={() => void mixAgain().then((done) => say(done ? t.mixed : t.mixFailed))}>{busy ? t.mixingShort : t.mixGo}</Action></Row>}
    </>
  )
}

function LibraryPart({ t }: { t: Texts }) {
  const { folders } = useLibrary((s) => s.settings)
  const set = useLibrary((s) => s.set)
  const forget = (): void => useUi.getState().set({ dialog: { title: t.forgetQuestion, detail: t.forgetDetail, confirm: t.remove, danger: true, run: () => {
    useLibrary.setState({ history: [], stats: [] })
    useUi.getState().say(t.forgotten)
  } } })
  return (
    <>
      <Row label={t.folders} hint={t.addFolderHint}><Action onClick={() => void addFolder()}>{t.addFolder}</Action></Row>
      {folders.map((f) => (
        <div key={f} className="flex items-center justify-between gap-4 text-small text-ink-2"><span className="truncate select-text">{f}</span><IconButton label={`${t.remove}: ${f}`} onClick={() => set({ folders: folders.filter((x) => x !== f) })}><X /></IconButton></div>
      ))}
      <Row label={t.backup} hint={t.backupHint}><Action onClick={() => void saveBackup()}>{t.backupAll}</Action><Action onClick={() => void openBackup()}>{t.backupOpen}</Action></Row>
      <Row label={t.forget} hint={t.forgetHint}><Action onClick={forget}>{t.remove}</Action></Row>
      <Row label={t.data} hint={t.dataHint}><Action onClick={() => void window.kulisse.system.openData()}>{t.open}</Action></Row>
    </>
  )
}

function DiscordPart({ t }: { t: Texts }) {
  const { discord } = useLibrary((s) => s.settings)
  const set = useLibrary((s) => s.set)
  const state = useDiscord((s) => s.state)
  return (
    <>
      <Toggle label={t.discord} hint={t.discordHint} on={discord} onChange={(discord) => set({ discord })} />
      {discord && state !== 'off' && <p role="status" className={`mt-1 text-small ${state === 'bad-id' ? 'text-alert' : 'text-ink-2'}`}>{t.discordStates[state]}</p>}
    </>
  )
}

function Keys({ t }: { t: Texts }) {
  const keys: [string, string][] = [
    ['↑ ↓', t.keyBrowse], ['Enter', `${t.open}, ${t.play}`], ['Esc', t.keyBack], [t.keySpace, t.keyPause], ['← →', t.keySeek], [`${t.keyCtrl} K`, t.search], [`${t.keyCtrl} F`, t.filter],
    [`${t.keyCtrl} 1–4`, t.keyTabs], ['K', t.sound], ['F', `${t.fullscreen}, ${t.lyrics}`], ['L', t.karaoke], ['Alt ↑ ↓', t.keyMove], [t.keyEntf, t.keyRemove],
  ]
  return (
    <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-8 gap-y-3 py-3 text-small text-ink-2">
      {keys.map(([k, what]) => <div key={k} className="contents"><dt className="num text-tiny text-ink">{k}</dt><dd>{what}</dd></div>)}
    </dl>
  )
}

function About({ t }: { t: Texts }) {
  const current = useUpdate((s) => s.current)
  const look = async (): Promise<void> => {
    const r = await window.kulisse.update.check()
    useUi.getState().say(!r.ok || !r.value ? t.updateOffline : useUpdate.getState().next ? t.updateReady : t.updateNone)
  }
  return (
    <>
      <Row label={t.version(current)} hint={t.versionHint}><Action onClick={() => void look()}>{t.updateCheck}</Action></Row>
      <Row label={t.news} hint={t.newsHint}><Action onClick={() => window.open(`${REPO}/releases`)}>{t.open}</Action></Row>
      <Row label={t.report} hint={t.reportHint}><Action onClick={() => window.open(`${REPO}/issues/new/choose`)}>{t.open}</Action></Row>
      <Row label="GitHub" hint={t.githubHint}><Action onClick={() => window.open(REPO)}>{t.open}</Action></Row>
    </>
  )
}

const ALL: { id: keyof Texts['parts']; icon: LucideIcon; show(props: { t: Texts }): ReactNode }[] = [
  { id: 'account', icon: UserRound, show: Account }, { id: 'general', icon: SlidersHorizontal, show: General }, { id: 'look', icon: Palette, show: Look },
  { id: 'playback', icon: Play, show: Playback }, { id: 'lyrics', icon: MicVocal, show: LyricsPart }, { id: 'bar', icon: PictureInPicture2, show: MiniBar },
  { id: 'mixes', icon: CassetteTape, show: Mixtapes }, { id: 'library', icon: FolderOpen, show: LibraryPart }, { id: 'discord', icon: Users, show: DiscordPart },
  { id: 'keys', icon: Keyboard, show: Keys }, { id: 'about', icon: Info, show: About },
]

export function SettingsView() {
  // Without an application Discord shows nothing, so there is nothing to set
  const PARTS = ALL.filter((p) => p.id !== 'discord' || discordApp())
  const t = useT()
  const playing = usePlayer((s) => s.queue.index >= 0)
  const chosen = Math.min(useUi((s) => s.selected.settings ?? 0), PARTS.length - 1)
  const choose = (i: number): void => useUi.getState().select('settings', Math.min(PARTS.length - 1, Math.max(0, i)))
  useNav({ move: (by) => choose(chosen + by), open: () => (document.activeElement as HTMLElement | null)?.click() })
  const { id, show: Part } = PARTS[chosen]!
  return (
    <div className="absolute inset-0">
      <div className={`absolute top-18 left-1/2 grid w-[calc(var(--u)*980)] max-w-[calc(100vw-48px)] -translate-x-1/2 grid-cols-[calc(var(--u)*230)_1fr] gap-x-12 ${playing ? 'bottom-34' : 'bottom-16'}`}>
        <nav aria-label={t.settings} className="flex min-h-0 flex-col gap-0.5 overflow-y-auto pr-1">
          <h1 className="shadow-text mb-3 ml-4 text-[calc(var(--u)*30)] leading-tight font-medium tracking-[-0.02em]">{t.settings}</h1>
          {PARTS.map(({ id, icon: Icon }, i) => (
            <button key={id} type="button" aria-current={i === chosen ? 'page' : undefined} className="part press" onClick={() => choose(i)}><Icon aria-hidden />{t.parts[id]}</button>
          ))}
        </nav>
        <section key={id} id="settings" aria-labelledby="part-title" className="part-in min-h-0 overflow-y-auto pr-5 pb-4">
          <h2 id="part-title" className="shadow-text mb-3 text-[calc(var(--u)*30)] leading-tight font-medium tracking-[-0.02em]">{t.parts[id]}</h2>
          <Part key={id} t={t} />
        </section>
      </div>
      <Hints />
    </div>
  )
}
