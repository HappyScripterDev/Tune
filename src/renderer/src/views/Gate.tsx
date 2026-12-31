import { type AccountState, accountProblem } from '@shared/account'
import type { ErrorCode } from '@shared/types'
import { Eye, EyeOff } from 'lucide-react'
import { type FormEvent, type HTMLInputAutoCompleteAttribute, type ReactNode, useState } from 'react'
import { useFrame, useScale } from '../hooks'
import { errorText, useT } from '../i18n'
import { Background } from '../ui/Background'
import { IconButton } from '../ui/Controls'
import { Sign } from '../ui/Logo'
import { UpdateBanner } from '../ui/UpdateBanner'
import { WindowButtons } from '../ui/WindowButtons'

const FIELD: Partial<Record<ErrorCode, string>> = { 'bad-name': 'name', 'bad-email': 'email', 'email-taken': 'email', 'bad-password': 'password' }

function Field({ id, label, value, onChange, type = 'text', complete, wrong, focus, children }: { id: string; label: string; value: string; onChange(value: string): void; type?: string; complete: HTMLInputAutoCompleteAttribute; wrong: boolean; focus?: boolean; children?: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 ml-5 block text-small text-ink-2">{label}</label>
      <div className={`field ${wrong ? 'field-wrong' : ''}`}>
        <input id={id} type={type} autoFocus={focus} autoComplete={complete} spellCheck={false} maxLength={254} aria-invalid={wrong} aria-describedby="gate-note" value={value} onChange={(e) => onChange(e.target.value)} className="min-w-0 flex-1 bg-transparent text-meta outline-none" />
        {children}
      </div>
    </div>
  )
}

/** Ohne Konto geht es nicht weiter. Das Konto liegt nur auf diesem PC. */
export function Gate({ state, onDone }: { state: AccountState; onDone(): void }) {
  useScale()
  useFrame()
  const t = useT()
  const [fresh, setFresh] = useState(!state.known)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<ErrorCode | null>(null)

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    if (busy) return
    const wrong = fresh ? accountProblem(email, password, name) : null
    setProblem(wrong)
    if (wrong) return document.getElementById(FIELD[wrong]!)?.focus()
    setBusy(true)
    const r = fresh ? await window.kulisse.account.register(email, password, name) : await window.kulisse.account.login(email, password)
    if (r.ok) return onDone()
    setBusy(false)
    setProblem(r.code)
    document.getElementById(FIELD[r.code] ?? 'password')?.focus()
  }
  const change = (set: (v: string) => void) => (v: string): void => {
    set(v)
    setProblem(null)
  }
  const bad = (id: string): boolean => !!problem && (FIELD[problem] === id || (problem === 'wrong-login' && id !== 'name'))

  return (
    <>
      <Background />
      <div className="drag fixed inset-x-0 top-0 h-14" />
      <main className="fixed inset-0">
        <div aria-hidden className="absolute left-[calc(50%-var(--u)*430)] grid size-[calc(var(--u)*370)] -translate-y-1/2 place-items-center rounded-cover bg-[#131519] shadow-[0_24px_60px_rgb(0_0_0/0.45)]" style={{ top: '50%' }}><Sign className="size-[46%]" /></div>
        <form key={String(fresh)} noValidate onSubmit={(e) => void submit(e)} className="absolute top-1/2 left-[calc(50%+var(--u)*10)] flex w-[calc(var(--u)*420)] -translate-y-1/2 flex-col gap-3.5">
          <h1 className="shadow-text text-name leading-tight font-medium tracking-[-0.02em]">{fresh ? t.register : t.login}</h1>
          <p className="shadow-text -mt-1.5 mb-1 text-small text-ink-2">{fresh ? t.registerHint : t.loginHint}{fresh && state.keeps && ` ${t.registerKeeps}`}</p>
          {fresh && <Field id="name" label={t.accountName} value={name} onChange={change(setName)} complete="nickname" wrong={bad('name')} focus />}
          <Field id="email" label={t.accountEmail} type="email" value={email} onChange={change(setEmail)} complete="email" wrong={bad('email')} focus={!fresh} />
          <Field id="password" label={t.accountPassword} type={open ? 'text' : 'password'} value={password} onChange={change(setPassword)} complete={fresh ? 'new-password' : 'current-password'} wrong={bad('password')}>
            <IconButton label={open ? t.hidePassword : t.showPassword} on={open} onClick={() => setOpen(!open)}>{open ? <EyeOff /> : <Eye />}</IconButton>
          </Field>
          <p id="gate-note" role={problem ? 'alert' : undefined} className={`ml-5 min-h-[1.4em] text-small ${problem ? 'text-alert' : 'text-ink-2'}`}>{problem ? errorText(problem) : fresh ? t.passwordHint : ''}</p>
          <div className="flex items-center gap-3">
            <button type="submit" disabled={busy} className="btn press">{fresh ? t.register : t.login}</button>
            <button type="button" className="btn btn-quiet press" onClick={() => { setFresh(!fresh); setProblem(null) }}>{fresh ? t.toLogin : t.toRegister}</button>
          </div>
        </form>
      </main>
      <UpdateBanner />
      <WindowButtons />
    </>
  )
}
