import type { Account } from '@shared/account'
import { create } from 'zustand'

/** Aendert sich nur durch An- und Abmelden, danach laedt die Oberflaeche neu */
export const useAccount = create<Account>()(() => ({ name: '', email: '' }))
