/** The colours of a side as clay. */
import { club, type Kit } from '../clubs.ts'
import type { Side } from '../contract.ts'
import { linear, mixed, type V3 } from './mesh.ts'

export type Colors = { a: V3; b: V3; trim: V3; /** For the emblem and small parts on `a`. */ mark: V3; band: V3; /** The letter on the band. */ sign: V3; pattern: Kit['pattern']; emblem: string }
export const bright = (c: V3) => c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07
/** How far apart two colours are to the eye, roughly 0 to 1. */
const apart = (a: V3, b: V3) => { const g = (c: V3) => c.map((x) => Math.cbrt(x)); const p = g(a), q = g(b); return Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.4, p[2] - q[2]) }
/** Pigment is never fully black, white or pure. This keeps room for light and relief. */
const pigment = (hex: string): V3 => { const c = linear(hex), l = bright(c); return mixed(c, [l, l, l], 0.03).map((x) => Math.min(0.02 + x * 0.93, 0.86)) as V3 }

export function colors(side: Side): Colors {
  const c = club(side.club), k = side.away ? c.away : c.home, a = pigment(k.a), b = pigment(k.b), trim = pigment(k.trim)
  const mark = apart(a, trim) >= Math.min(0.42, apart(a, b)) ? trim : b, light = bright(a) > 0.3
  return { a, b, trim, mark, band: pigment(light ? '#1f6f8f' : '#f2c230'), sign: pigment(light ? '#f6f0e0' : '#26232a'), pattern: k.pattern, emblem: c.emblem }
}
