import type { Track } from '@shared/types'

export const clock = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds))
  const rest = `${String(Math.floor(s / 60) % 60).padStart(s >= 3600 ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`
  return s >= 3600 ? `${Math.floor(s / 3600)}:${rest}` : rest
}
export const names = (track: Track): string => track.artists.map((a) => a.name).join(', ')
