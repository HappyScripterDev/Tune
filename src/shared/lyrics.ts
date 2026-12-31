import type { LyricLine } from './types'

const STAMP = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g

export function parseLrc(lrc: string): LyricLine[] {
  const offset = Number(/^\[offset:\s*([+-]?\d+)\s*\]/im.exec(lrc)?.[1] ?? 0) / 1000
  const lines: LyricLine[] = []
  for (const raw of lrc.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(STAMP)]
    if (stamps.length === 0) continue
    const text = raw.replace(STAMP, '').replace(/<\d+:\d+(?:\.\d+)?>/g, '').trim()
    for (const [, min, sec, frac] of stamps) {
      const start = Number(min) * 60 + Number(sec) + (frac ? Number(`0.${frac}`) : 0)
      // LRC: positiver Versatz zeigt den Text frueher
      lines.push({ text, start: Math.max(0, start - offset) })
    }
  }
  return lines.sort((a, b) => a.start - b.start)
}

/** Format `lyricsfile` von LRCLIB, bereits aus YAML gelesen. */
export function parseLyricsfile(data: unknown): LyricLine[] {
  const lines = (data as { lines?: unknown } | null)?.lines
  if (!Array.isArray(lines)) return []
  const ms = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v / 1000 : undefined)
  return lines
    .flatMap((line): LyricLine[] => {
      const start = ms(line?.start_ms)
      if (start === undefined || typeof line.text !== 'string') return []
      const words = Array.isArray(line.words)
        ? line.words.flatMap((w: { text?: unknown; start_ms?: unknown } | null) => {
            const at = ms(w?.start_ms)
            return at === undefined ? [] : [{ text: String(w?.text ?? ''), start: at }]
          })
        : []
      // Nur echte, vollstaendige Wortzeiten zaehlen
      const complete = words.length > 0 && words.length === line.words.length
      return [{ text: line.text.trim(), start, end: ms(line.end_ms), ...(complete ? { words } : {}) }]
    })
    .sort((a, b) => a.start - b.start)
}

/** Index des letzten Eintrags, der schon begonnen hat, sonst -1. */
export function activeIndex(entries: readonly { start: number }[], time: number): number {
  let low = 0
  let high = entries.length
  while (low < high) {
    const mid = (low + high) >> 1
    if (entries[mid]!.start <= time) low = mid + 1
    else high = mid
  }
  return low - 1
}
