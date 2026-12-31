import { BLEND_MODES, BLEND_SECONDS, defaultBlend } from '@shared/blend'
import { defaultSound, PITCH, sameSound, TEMPO, withLink, withPitch, withTempo } from '@shared/sound'
import type { Sound } from '@shared/types'
import { AnimatePresence, motion } from 'framer-motion'
import { Plus, RotateCcw, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useReduce } from '../hooks'
import { useT } from '../i18n'
import { useLibrary } from '../state/library'
import { useCurrent } from '../state/player'
import { useUi } from '../state/ui'
import { IconButton } from './Controls'
import { Equalizer } from './Equalizer'
import { Ruler } from './Ruler'

const SPEEDS = [0.8, 0.9, 1, 1.15, 1.25, 1.35]
const signed = (v: number): string => `${v > 0.04 ? '+' : ''}${(Math.abs(v) < 0.05 ? 0 : v).toFixed(1)} st`

const Switch = ({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange(on: boolean): void }) => (
  <button type="button" role="switch" aria-checked={on} className="flex w-full items-center justify-between gap-4 rounded-full py-1.5 text-left" onClick={() => onChange(!on)}>
    <span className="min-w-0"><span className="block text-small font-semibold">{label}</span>{hint && <span className="block text-tiny text-ink-2">{hint}</span>}</span>
    <span aria-hidden className="switch" data-on={on} />
  </button>
)

export function SoundButton() {
  const t = useT()
  const open = useUi((s) => s.sound)
  return <IconButton label={t.sound} on={open} onClick={() => useUi.getState().set({ sound: !open })}><SlidersHorizontal /></IconButton>
}

export function SoundPanel() {
  const open = useUi((s) => s.sound)
  return <AnimatePresence>{open && <Panel />}</AnimatePresence>
}

function Panel() {
  const t = useT()
  const reduce = useReduce()
  const box = useRef<HTMLElement>(null)
  const { sound, blend } = useLibrary((s) => s.settings)
  const profiles = useLibrary((s) => s.profiles)
  const chosen = profiles.find((p) => sameSound(p.sound, sound))
  const keepProfile = (): void => useUi.getState().set({ dialog: { title: t.saveProfile, detail: t.profileDetail, input: { label: t.profileName, value: '' }, confirm: t.save, run: (name) => useLibrary.getState().saveProfile(name, sound) } })
  const cloud = useCurrent()?.source === 'soundcloud'
  const set = (next: Sound): void => useLibrary.getState().set({ sound: next })
  const close = (): void => useUi.getState().set({ sound: false })
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  const away = reduce ? 'translateY(0px)' : 'translateY(28px)'
  return (
    <div className="fixed inset-0 z-30">
      <button type="button" tabIndex={-1} aria-label={t.close} className="absolute inset-0 size-full" onClick={close} />
      <motion.section ref={box} tabIndex={-1} role="dialog" aria-label={t.sound}
        className="absolute bottom-6 left-1/2 max-h-[calc(100vh-48px)] w-[min(calc(100vw-48px),max(840px,calc(var(--u)*880)))] overflow-y-auto rounded-[28px] bg-[#131519] px-6 pt-4 pb-5 shadow-[0_30px_80px_rgb(0_0_0/0.6)] outline-none"
        style={{ x: '-50%' }} initial={{ opacity: 0, transform: `translateX(-50%) ${away}` }} animate={{ opacity: 1, transform: 'translateX(-50%) translateY(0px)', transition: { duration: 0.26, ease: [0.23, 1, 0.32, 1] } }} exit={{ opacity: 0, transform: `translateX(-50%) ${away}`, transition: { duration: 0.16, ease: [0.23, 1, 0.32, 1] } }}>
        <header className="mb-3 flex items-center gap-4">
          <h2 className="text-meta font-semibold">{t.sound}</h2>
          <div role="group" aria-label={t.profiles} className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1 [scrollbar-width:none]">
            {profiles.map((p) => <button key={p.id} type="button" aria-pressed={p === chosen} className="chip press max-w-48 shrink-0 truncate" onClick={() => set({ ...p.sound, keep: sound.keep })}>{p.name}</button>)}
            {chosen ? <button type="button" className="chip press grid shrink-0 place-items-center" aria-label={t.removeProfile(chosen.name)} title={t.removeProfile(chosen.name)} onClick={() => useLibrary.getState().removeProfile(chosen.id)}><Trash2 size={14} /></button>
              : <button type="button" className="chip press flex shrink-0 items-center gap-1" onClick={keepProfile}><Plus size={14} />{t.saveProfile}</button>}
          </div>
          <div className="flex"><IconButton label={t.resetAll} onClick={() => useLibrary.getState().set({ sound: { ...defaultSound, keep: sound.keep }, blend: defaultBlend })}><RotateCcw /></IconButton><IconButton label={t.close} onClick={close}><X /></IconButton></div>
        </header>
        <div className="grid grid-cols-[1fr_1.15fr] gap-x-10">
          <div className="flex flex-col gap-4">
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="text-small font-semibold">{t.tempo}</h3>
                <div className="flex gap-0.5">{SPEEDS.map((v) => <button key={v} type="button" disabled={cloud} aria-pressed={Math.abs(sound.tempo - v) < 0.004} className="chip chip-small num press" onClick={() => set(withTempo(sound, v))}>{v}</button>)}</div>
              </div>
              <Ruler label={t.tempo} value={sound.tempo} {...TEMPO} step={0.01} neutral={1} disabled={cloud} format={(v) => `×${v.toFixed(2)}`} onChange={(v) => set(withTempo(sound, v))} />
              {cloud && <p className="mt-1 text-tiny text-ink-2">{t.noTempo}</p>}
            </div>
            <div>
              <h3 className="mb-2 text-small font-semibold">{t.pitch}</h3>
              <Ruler label={t.pitch} value={sound.pitch} min={-PITCH} max={PITCH} step={0.1} neutral={0} format={signed} onChange={(v) => set(withPitch(sound, v))} />
            </div>
            <div>
              <Switch label={t.linked} hint={t.linkedHint} on={sound.linked} onChange={(on) => set(withLink(sound, on))} />
              <Switch label={t.keep} hint={t.keepHint} on={sound.keep} onChange={(keep) => set({ ...sound, keep })} />
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <div>
              <Switch label={t.equalizer} on={sound.eq} onChange={(eq) => set({ ...sound, eq })} />
              <div className="mt-1"><Equalizer gains={sound.gains} on={sound.eq} onChange={(gains) => set({ ...sound, gains, eq: true })} /></div>
            </div>
            <div>
              <Switch label={t.reverb} hint={t.reverbHint} on={sound.reverb} onChange={(reverb) => set({ ...sound, reverb })} />
              <div className="mt-1.5"><Ruler label={t.reverb} value={sound.room} min={0} max={1} step={0.05} neutral={0.5} disabled={!sound.reverb} format={(v) => `${Math.round(v * 100)} %`} onChange={(room) => set({ ...sound, room })} /></div>
            </div>
          </div>
          <div className="mt-5">
            <h3 className="mb-2 text-small font-semibold">{t.blend}</h3>
            <div className="flex flex-wrap gap-1">{BLEND_MODES.map((mode) => <button key={mode} type="button" aria-pressed={blend.mode === mode} className="chip press" onClick={() => useLibrary.getState().set({ blend: { ...blend, mode } })}>{t.blends[mode]}</button>)}</div>
            <p className="mt-2 text-tiny text-ink-2">{t.blendHints[blend.mode]}</p>
          </div>
          <div className="mt-5"><h3 className="mb-2 text-small font-semibold">{t.blendLength}</h3><Ruler label={t.blendLength} value={blend.seconds} {...BLEND_SECONDS} step={0.5} neutral={defaultBlend.seconds} disabled={blend.mode === 'off'} format={(v) => `${v.toFixed(1)} s`} onChange={(seconds) => useLibrary.getState().set({ blend: { ...blend, seconds } })} /></div>
        </div>
      </motion.section>
    </div>
  )
}
