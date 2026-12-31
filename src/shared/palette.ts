type Hsl = { h: number; s: number; l: number }

const toHsl = (r: number, g: number, b: number): Hsl => {
  const [R, G, B] = [r / 255, g / 255, b / 255]
  const max = Math.max(R, G, B)
  const min = Math.min(R, G, B)
  const d = max - min
  const l = (max + min) / 2
  if (d === 0) return { h: 0, s: 0, l }
  const h = max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4
  return { h: h * 60, s: d / (1 - Math.abs(2 * l - 1)), l }
}

export const luminance = ({ h, s, l }: Hsl): number => {
  const channel = (n: number): number => {
    const k = (n + h / 30) % 12
    const c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4)
}

/** Bis zu dieser Leuchtdichte hat auch abgeblendeter Text noch 4,5:1 */
export const MAX_LUMINANCE = 0.05

/** Vier dunkle Farben aus einem Bild (BGRA), die haeufigste zuerst. */
export function extractPalette(bgra: Uint8Array): string[] {
  const bins = new Map<string, { weight: number; h: number; s: number; l: number; n: number }>()
  for (let i = 0; i + 3 < bgra.length; i += 4) {
    const c = toHsl(bgra[i + 2]!, bgra[i + 1]!, bgra[i]!)
    const grey = c.s < 0.12 || c.l < 0.06 || c.l > 0.94
    const id = grey ? `g${Math.round(c.l * 3)}` : `h${Math.floor(c.h / 30)}-${Math.round(c.l * 2)}`
    const bin = bins.get(id) ?? { weight: 0, h: 0, s: 0, l: 0, n: 0 }
    bin.weight += grey ? 0.25 : 0.4 + c.s
    bin.h += c.h; bin.s += grey ? 0 : c.s; bin.l += c.l; bin.n++
    bins.set(id, bin)
  }
  const top = [...bins.values()].sort((a, b) => b.weight - a.weight).slice(0, 4)
  const css = top.map((b) => {
    const color = { h: b.h / b.n, s: Math.min(0.7, b.s / b.n), l: Math.min(0.4, Math.max(0.1, b.l / b.n)) }
    while (luminance(color) > MAX_LUMINANCE) color.l -= 0.01
    return `hsl(${Math.round(color.h)} ${Math.round(color.s * 100)}% ${Math.floor(color.l * 100)}%)`
  })
  while (css.length > 0 && css.length < 4) css.push(css[css.length % top.length]!)
  return css
}
