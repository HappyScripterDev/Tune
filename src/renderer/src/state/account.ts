import type { Account } from '@shared/account'
import { create } from 'zustand'

/** Only changes by signing in and out, the interface reloads afterwards */
export const useAccount = create<Account>()(() => ({ name: '', email: '' }))
