import { current } from '@shared/queue'
import type { DiscordState, Presence } from '@shared/types'
import { create } from 'zustand'
import { names } from './format'
import { useLibrary } from './state/library'
import { rateOf, usePlayer } from './state/player'

export const useDiscord = create<{ state: DiscordState }>()(() => ({ state: 'off' }))

/** Zeigt den laufenden Titel bei Discord, solange er spielt. Ausgeschaltet geht nichts hinaus. */
export function initDiscord(): void {
  let sent = ''
  let start = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let again: ReturnType<typeof setTimeout> | undefined
  const send = async (): Promise<void> => {
    timer = undefined
    const { discord, discordId } = useLibrary.getState().settings
    const { queue, state, time, duration, at } = usePlayer.getState()
    // Zwischen zwei Titeln soll der Status nicht flackern
    if (state === 'loading') return
    const track = current(queue)?.track
    const id = discord ? discordId : ''
    let presence: Presence | null = null
    if (id && track && state === 'playing') {
      const rate = rateOf(track)
      const began = Date.now() - (performance.now() - at) - (time / rate) * 1000
      // Kleine Schwankungen sind kein Sprung im Titel
      if (Math.abs(began - start) > 3000) start = began
      presence = { title: track.title, artist: names(track), start, end: duration > 0 ? start + (duration / rate) * 1000 : 0, ...(track.album ? { album: track.album.name } : {}), ...(track.cover ? { cover: track.cover } : {}) }
    }
    const text = JSON.stringify([id, presence?.title, presence?.artist, presence?.start, Math.round((presence?.end ?? 0) / 3000)])
    if (text === sent) return
    sent = text
    const r = await window.kulisse.discord.show(id, presence)
    const next = r.ok ? r.value : 'not-running'
    useDiscord.setState({ state: next })
    // Laeuft Discord noch nicht, versucht es Tune in einer halben Minute wieder
    clearTimeout(again)
    if (next === 'not-running') again = setTimeout(() => { sent = ''; plan() }, 30000)
  }
  // Schnelles Weiterschalten soll Discord nicht fluten
  const plan = (): void => void (timer ??= setTimeout(() => void send(), 1000))
  plan()
  usePlayer.subscribe(plan)
  useLibrary.subscribe((s, old) => s.settings !== old.settings && plan())
}
