/** Which kit each side wears. */
import { club, type Kit } from '../clubs.ts'
import type { Side } from '../contract.ts'

const lab = (hex: string): [number, number, number] => {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.6299 * b)
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.026 * l + 0.7828 * m - 0.8087 * s]
}
/** How much of the disc each colour covers. */
const share: Record<Kit['pattern'], number> = { plain: 0.85, stripes: 0.5, halves: 0.5, hoop: 0.65, sash: 0.75 }
const blend = (k: Kit) => { const a = lab(k.a), b = lab(k.b), s = share[k.pattern]; return a.map((v, i) => v * s + b[i] * (1 - s)) }
const far = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
/** 0 is the same, about 0.1 is hard to tell apart on a small screen. The top of a piece shows the main colour, so that counts most. */
export const apart = (x: Kit, y: Kit) => 0.7 * far(lab(x.a), lab(y.a)) + 0.3 * far(blend(x), blend(y))

/** How far apart two kits are from light to dark. That is what the eye reads first, also in a small picture. */
export const contrast = (x: Kit, y: Kit) => Math.abs(lab(x.a)[0] - lab(y.a)[0])
export const ENOUGH = 0.26
const worn = (s: Side) => club(s.club)[s.away ? 'away' : 'home']

/** Two sides are always one light and one dark, and the first keeps its home kit. Three or four are as far apart as their kits allow. */
export function dress(clubs: string[]): Side[] {
  if (clubs.length > 2) return dressMany(clubs)
  const sides: Side[] = []
  for (const id of clubs) {
    const score = (away: boolean) => Math.min(9, ...sides.map((s) => Math.min(contrast(club(id)[away ? 'away' : 'home'], worn(s)), ENOUGH)))
    const same = sides.some((s) => s.club === id), home = score(false)
    sides.push({ club: id, away: same || (home < ENOUGH && score(true) > home) })
  }
  return sides
}
/** The two sides that are hardest to tell apart. */
export const closest = (sides: Side[]) => Math.min(...sides.flatMap((s, i) => sides.slice(i + 1).map((t) => apart(worn(s), worn(t)))))
/** Tries every mix of home and away kits. The mix whose closest pair is furthest apart wins, and on a tie the one with more home kits. */
function dressMany(clubs: string[]): Side[] {
  const mixes = Array.from({ length: 2 ** clubs.length }, (_, n) => {
    const sides = clubs.map((id, i) => ({ club: id, away: !!(n & (1 << i)) }))
    // Teams of one club in the same kit count first, because nothing else tells them apart.
    return { sides, twins: sides.length - new Set(sides.map((s) => s.club + s.away)).size, gap: closest(sides), homes: sides.filter((s) => !s.away).length }
  })
  return mixes.reduce((best, m) => (m.twins - best.twins || best.gap - m.gap || best.homes - m.homes) < 0 ? m : best).sides
}
/** The plate of a side during play: a field of its main colour, and a colour for the words on it. */
export function field(side: Side): { main: string; second: string; ink: string; /** Behind the small piece, light under a dark side and dark under a light one. */ under: string } {
  const k = worn(side), light = lab(k.a)[0] > 0.66
  return { main: k.a, second: k.b === k.a ? k.trim : k.b, ink: light ? '#241a22' : '#fff6e2', under: light ? '#5d6078' : '#efe4cd' }
}
