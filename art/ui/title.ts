/** "Clay Cup" in rolled clay, with the ball that lies on the u. */
import { any, arc, coil, disc, relief, type P, type Shape } from './lib/relief.ts'
import { fbm, mix, noise, scatter, smooth } from './lib/noise.ts'
import { march } from './lib/march.ts'
import { lin, type Pixels, type Rgb } from './lib/png.ts'
import { soccer } from './things.ts'

const W = 1160, H = 345, T = 25
/** A roll is never exactly even. */
const thick = (seed: number, t = T) => (k: number) => t * (0.95 + 0.14 * noise(k * 5, seed, 3)) * (0.9 + 0.1 * smooth(0, 0.06, Math.min(k, 1 - k)))
const at = (x: number, y: number, s: Shape): Shape => (a, b) => s(a - x, b - y)
const bowl = (rx: number, ry: number) => arc(0, 0, rx, 0, 360, ry, 40)
const C = (seed: number) => coil(arc(0, 0, 76, -44, -316, 92, 44), thick(seed, T + 1.5))
const LETTERS: [Shape, boolean][] = [
  [at(118, 142, C(1)), false],
  [coil([[236, 48], [235, 130], [237, 212], [246, 231], [262, 234]], thick(2)), false],
  [any(at(338, 182, coil(bowl(47, 50), thick(3, T - 1))), coil([[389, 128], [388, 190], [392, 222], [408, 234]], thick(4))), false],
  [any(coil([[448, 130], [466, 180], [490, 226]], thick(5)), coil([[537, 130], [512, 190], [486, 256], [466, 290], [438, 300]], thick(6))), false],
  [at(672, 142, C(7)), true],
  [any(coil([[774, 130], [773, 172], ...arc(822, 184, 48, 170, 20, 49, 16), [874, 172]], thick(8)), coil([[876, 130], [875, 190], [879, 222], [893, 234]], thick(9))), true],
]
const last: [Shape, boolean] = [any(coil([[936, 130], [935, 200], [934, 300]], thick(10)), at(982, 182, coil(bowl(46, 50), thick(11, T - 1)))), true]

export function title(): Pixels {
  const shift = 6, w = W + 70
  const cream = lin('#dcc59c'), fired = lin('#a33a1c'), ochre = lin('#c8842c')
  /** Two clays that were rolled together. */
  const marble = (a: Rgb, b: Rgb, amount: number, seed: number) => (x: number, y: number): Rgb => {
    const v = fbm(x / 60 + fbm(x / 40, y / 40, seed) * 2.4, y / 22 + x / 90, seed + 3), k = smooth(1 - amount, 1 - amount + 0.05, v)
    return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]
  }
  const GAP = [0, 13, 24, 36, 92, 108, 128]
  const all = [...LETTERS, last].map(([d, cup], i) => ({ d: at(shift + GAP[i], 0, d), height: 31, bevel: 23, wobble: 1.6, rough: 1.3, color: cup ? marble(fired, ochre, 0.3, 40 + i) : marble(cream, ochre, 0.32, 20 + i), prints: scatter(w, H, 26, 27, 60 + i) }))
  const scale = 1.25, bx = 939, by = 82, r = 47
  const px = relief(w, H, [...all, { d: disc(bx, by, r - 5), height: 44, bevel: 40, wobble: 0, color: '#8a7a64' }], { scale, seed: 12, ridge: 5 })
  // The ball has real depth, so it comes from the ray marcher.
  const size = Math.round(r * 2.16 * scale), b = march({ ...soccer, ground: undefined }, size, size, { span: 0.8 * 2.16, pitch: 24 })
  const ox = Math.round(bx * scale - size / 2), oy = Math.round(by * scale - size / 2)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const s = (y * size + x) * 4, o = ((y + oy) * px.w + x + ox) * 4, a = b.data[s + 3] / 255, under = px.data[o + 3] / 255, sum = a + under * (1 - a)
    if (!a || y + oy < 0) continue
    for (let q = 0; q < 3; q++) px.data[o + q] = (b.data[s + q] * a + px.data[o + q] * under * (1 - a)) / sum
    px.data[o + 3] = sum * 255
  }
  return px
}
