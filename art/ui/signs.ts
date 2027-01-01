/** One set of signs on a grid of 48, drawn with rolled lines of the same width. */
import { any, arc, box, but, coil, disc, poly, ring, type P, type Shape } from './lib/relief.ts'

const T = 2.7
const line = (...p: P[]) => coil(p, T)
const head = (x: number, y: number, a: number, s = 8): Shape => {
  const r = (a * Math.PI) / 180, at = (f: number, k: number): P => [x + Math.cos(r) * f - Math.sin(r) * k, y + Math.sin(r) * f + Math.cos(r) * k]
  return poly([at(s * 0.85, 0), at(-s * 0.55, s * 0.85), at(-s * 0.55, -s * 0.85)], 1.3)
}
const speaker = any(poly([[7, 19], [13, 19], [21, 12], [21, 36], [13, 29], [7, 29]], 1.6))
export const SIGNS: Record<string, Shape> = {
  play: poly([[16, 10.5], [37, 24], [16, 37.5]], 3),
  undo: any(coil([[10, 17], ...arc(29, 26.5, 9.5, -90, 90), [17, 36]], T), line([19, 7.5], [9.5, 17], [19, 26.5])),
  again: any(coil(arc(24, 25.5, 13.5, 5, 285), T), head(28.6, 12.2, 14, 9)),
  hint: any(but(ring(24, 19.5, 11, T), box(24, 33, 5, 5, 0)), line([19.6, 30], [19.6, 34.5], [28.4, 34.5], [28.4, 30]), line([21.5, 41], [26.5, 41]), line([24, 18], [24, 24])),
  help: any(coil([...arc(24, 16.5, 8.6, -165, 62, 8.2), [24.6, 27.5], [24, 31]], T + 0.3), disc(24, 39.5, 3.5)),
  pause: any(box(17, 24, 3.6, 13.5, 2.4), box(31, 24, 3.6, 13.5, 2.4)),
  home: any(line([7.5, 24], [24, 9], [40.5, 24]), line([12.5, 23], [12.5, 39], [35.5, 39], [35.5, 23]), line([24, 38], [24, 30])),
  back: any(line([11, 24], [39, 24]), line([22, 12.5], [10.5, 24], [22, 35.5])),
  next: any(line([9, 24], [37, 24]), line([26, 12.5], [37.5, 24], [26, 35.5])),
  check: coil([[9.5, 25], [19.5, 35], [38.5, 13]], T + 0.5),
  cross: any(line([13, 13], [35, 35]), line([35, 13], [13, 35])),
  turn: any(but(box(24, 24, 9.5, 9.5, 2.5), box(24, 24, 4.6, 4.6, 1)), coil(arc(24, 24, 18, -75, 20), T - 0.3), head(40.6, 32, 104, 7), coil(arc(24, 24, 18, 105, 200), T - 0.3), head(7.4, 16, -76, 7)),
  effects: any(speaker, coil(arc(22, 24, 9.5, -44, 44), T - 0.3), coil(arc(22, 24, 17.5, -46, 46), T - 0.3)),
  music: any(disc(14.5, 35, 5.6), disc(33.5, 31, 5.6), line([18.3, 34], [18.3, 13.5], [37.3, 9.5], [37.3, 30]), line([18.3, 19.5], [37.3, 15.5])),
  voice: any(but(ring(24, 22, 15, T), box(12, 39, 5, 5, 0)), line([12.5, 33], [9.5, 41], [19, 36.5]), line([17, 22], [17, 22.01]), line([24, 22], [24, 22.01]), line([31, 22], [31, 22.01])),
  settings: any(line([8, 14], [40, 14]), line([8, 24], [40, 24]), line([8, 34], [40, 34]), disc(30, 14, 5), disc(16, 24, 5), disc(33, 34, 5)),
  learn: any(line([24, 14], [24, 38]), coil([[24, 14], [18, 10.5], [7.5, 11], [7.5, 34], [18, 34], [24, 38]], T - 0.2), coil([[24, 14], [30, 10.5], [40.5, 11], [40.5, 34], [30, 34], [24, 38]], T - 0.2)),
  swap: any(line([10, 17], [37, 17]), line([29.5, 9], [37.5, 17], [29.5, 25]), line([38, 32], [11, 32]), line([18.5, 24], [10.5, 32], [18.5, 40])),
  plus: any(line([24, 9], [24, 39]), line([9, 24], [39, 24])),
  slash: line([8, 8], [40, 40]),
  up: any(line([24, 38], [24, 12]), line([12.5, 22], [24, 10.5], [35.5, 22])),
  down: any(line([24, 10], [24, 36]), line([12.5, 26], [24, 37.5], [35.5, 26])),
}
