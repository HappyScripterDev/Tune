import type { ErrorCode } from './types'

/** Was die Oberflaeche ueber das Konto wissen darf. Passwort und Hash bleiben im Hauptprozess. */
export interface Account { name: string; email: string }
export interface AccountState {
  user: Account | null
  /** Auf diesem PC gibt es schon ein Konto */
  known: boolean
  /** Das erste Konto uebernimmt vorhandene Likes und Playlists */
  keeps: boolean
  language: 'de' | 'en'
}

export const PASSWORD = { min: 8, max: 200 }
export const NAME = { min: 2, max: 40 }

export const cleanEmail = (v: unknown): string | null => {
  const email = typeof v === 'string' ? v.trim().toLowerCase() : ''
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(email) ? email : null
}
export const cleanName = (v: unknown): string | null => {
  const name = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : ''
  return name.length >= NAME.min && name.length <= NAME.max ? name : null
}

/** Dieselbe Pruefung in Oberflaeche und Hauptprozess */
export const accountProblem = (email: unknown, password: unknown, name: unknown): ErrorCode | null =>
  !cleanName(name) ? 'bad-name' : !cleanEmail(email) ? 'bad-email'
  : typeof password !== 'string' || password.length < PASSWORD.min || password.length > PASSWORD.max ? 'bad-password' : null
