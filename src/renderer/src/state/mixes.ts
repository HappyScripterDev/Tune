import { assemble, plan, taste, today } from '@shared/mix'
import type { Mix, Track } from '@shared/types'
import { create } from 'zustand'
import { useLibrary } from './library'

/** Tune asks for the genre of this many artists per round */
const ASK = 15
const RETRY = 10 * 60 * 1000

export const useMixing = create<{ busy: boolean }>()(() => ({ busy: false }))

/** `false`: offline or throttled, try again later */
async function build(seed: string): Promise<boolean> {
  const all = taste(useLibrary.getState())
  const genres = { ...useLibrary.getState().genres }
  for (const { artist } of all.slice(0, ASK).filter((a) => genres[a.artist] === undefined)) {
    const r = await window.kulisse.music.genre(artist)
    // The other mixtapes work without a genre
    if (!r.ok) break
    genres[artist] = r.value
  }
  const items: Mix[] = []
  for (const p of plan(all, genres, seed)) {
    const related: Track[][] = []
    for (const track of p.seeds) {
      const r = await window.kulisse.music.related(track)
      if (r.ok) related.push(r.value)
      else if (r.code === 'offline' || r.code === 'throttled') return false
    }
    const mix = assemble(p, related, all, seed)
    if (mix) items.push(mix)
  }
  useLibrary.setState({ genres, mixes: { day: today(new Date()), items } })
  return true
}

let blocked = 0
async function run(seed: string): Promise<boolean> {
  if (useMixing.getState().busy) return false
  useMixing.setState({ busy: true })
  const done = await build(seed).catch(() => false)
  if (!done) blocked = Date.now() + RETRY
  useMixing.setState({ busy: false })
  return done
}

export const mixAgain = (): Promise<boolean> => run(String(Date.now()))

export function initMixes(): void {
  let tried = ''
  const look = (): void => {
    const { mixes, likes, history, settings } = useLibrary.getState()
    if (!settings.mixes) return
    const day = today(new Date())
    // As long as nothing came out, every new like or song is worth another try
    const state = `${day}:${mixes.items.length > 0 || likes.length + history.length}`
    if (Date.now() < blocked || tried === state || (mixes.day === day && mixes.items.length > 0)) return
    if (taste(useLibrary.getState()).length === 0) return
    tried = state
    void run(day).then((done) => {
      if (!done) tried = ''
    })
  }
  setTimeout(look, 1500)
  setInterval(look, 60 * 1000)
  let timer: ReturnType<typeof setTimeout> | undefined
  useLibrary.subscribe((s, before) => {
    if (s.likes === before.likes && s.history === before.history && s.settings.mixes === before.settings.mixes) return
    clearTimeout(timer)
    timer = setTimeout(look, 4000)
  })
}
