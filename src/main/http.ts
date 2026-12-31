import { net } from 'electron'
import { AppError } from './errors'

export async function request(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await net.fetch(url, { ...init, signal: init?.signal ?? AbortSignal.timeout(15000) })
  } catch {
    throw new AppError('offline')
  }
}
