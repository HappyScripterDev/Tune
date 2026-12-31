import { DISCORD_APP } from '@shared/discord'
import { current } from '@shared/queue'
import type { DiscordState, Presence } from '@shared/types'
import { create } from 'zustand'
import { names } from './format'
import { useLibrary } from './state/library'
import { rateOf, usePlayer } from './state/player'

/** The built-in application. Whoever entered an own one before 1.1 keeps it. */
export const discordApp = (): string => DISCORD_APP || useLibrary.getState().settings.discordId
export const useDiscord = create<{ state: DiscordState }>()(() => ({ state: 'off' }))

/** Shows the current track on Discord while it plays. Switched off, nothing leaves the PC. */
export function initDiscord(): void {
  let sent = ''
  let start = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let again: ReturnType<typeof setTimeout> | undefined
  const send = async (): Promise<void> => {
    timer = undefined
    const { discord } = useLibrary.getState().settings
    const { queue, state, time, duration, at } = usePlayer.getState()
    // The status should not flicker between two tracks
    if (state === 'loading') return
    const track = current(queue)?.track
    const id = discord ? discordApp() : ''
    let presence: Presence | null = null
    if (id && track && state === 'playing') {
      const rate = rateOf(track)
      const began = Date.now() - (performance.now() - at) - (time / rate) * 1000
      // Small wobbles are not a seek
      if (Math.abs(began - start) > 3000) start = began
      presence = { title: track.title, artist: names(track), start, end: duration > 0 ? start + (duration / rate) * 1000 : 0, ...(track.album ? { album: track.album.name } : {}), ...(track.cover ? { cover: track.cover } : {}) }
    }
    const text = JSON.stringify([id, presence?.title, presence?.artist, presence?.start, Math.round((presence?.end ?? 0) / 3000)])
    if (text === sent) return
    sent = text
    const r = await window.kulisse.discord.show(id, presence)
    const next = r.ok ? r.value : 'not-running'
    useDiscord.setState({ state: next })
    // If Discord is not running yet, Tune tries again in half a minute
    clearTimeout(again)
    if (next === 'not-running') again = setTimeout(() => { sent = ''; plan() }, 30000)
  }
  // Fast skipping should not flood Discord
  const plan = (): void => void (timer ??= setTimeout(() => void send(), 1000))
  plan()
  usePlayer.subscribe(plan)
  useLibrary.subscribe((s, old) => s.settings !== old.settings && plan())
}
