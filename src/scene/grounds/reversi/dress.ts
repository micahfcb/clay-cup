/** What wears the kit of a club on the snow: a pile of shirts on a sledge, two corner flags, and one half of the snowman's scarf. */
import type { Seat } from '../../../contract.ts'
import type { Colors } from '../../kit.ts'
import { ball, linear, Mesh, tube, type V3 } from '../../mesh.ts'
import { SNOW } from './layout.ts'
import { shirt, SHIRT } from './shirt.ts'

const same = (a: V3, b: V3) => a.every((x, i) => Math.abs(x - b[i]) < 0.03)
const second = (k: Colors) => (same(k.a, k.b) ? k.trim : k.b)
/** Place and turn of the n-th shirt in the pile of seat 0. */
export const inPile = (n: number): [number, number, number, number] => [SNOW.sledge.x + 0.03 * Math.sin(n * 4.1), SNOW.sledge.tall + n * (SHIRT.height - 0.012), SNOW.sledge.z + 0.04 * Math.cos(n * 2.7), 0.06 + 0.13 * Math.sin(n * 2.3)]
function flag(k: Colors, seed: number): Mesh {
  const m = new Mesh(), H = 0.86, b = second(k)
  m.add(tube([[0, -0.06, 0], [0.01, H / 2, 0], [0, H, 0]], 0.025, 6, { c: linear('#f1e7d3'), gloss: 0.5 })); m.place(ball(0.042, 5, { c: linear('#e0a63e'), gloss: 0.8, metal: 1 }), [0, H + 0.02, 0])
  for (const flip of [false, true]) m.skin(6, 4, (u, v) => [0.02 + u * 0.44, H - 0.03 - v * 0.32 + (v - 0.5) * u * 0.12 - u * 0.04, 0.055 * Math.sin(u * 5 + seed) * u + (flip ? -0.012 : 0.012)], { seams: true, flip: !flip, look: (u, v) => ({ c: k.pattern === 'hoop' ? (v > 0.25 && v < 0.75 ? b : k.a) : (k.pattern === 'halves' ? v > 0.5 : Math.floor(u * 3) % 2) ? b : k.a, gloss: 0.15, sky: 0.9 }) })
  return m
}
/** One side of the scarf: half of the ring around the neck, and an end that hangs down. */
function scarf(k: Colors, s: 1 | -1): Mesh {
  const m = new Mesh(), n = 6, b = second(k), at = (t: number): V3 => { const a = Math.PI / 2 - s * t * Math.PI; return [Math.cos(a) * 0.235, 0.02 * Math.sin(a * 2), Math.sin(a) * 0.235] }
  for (let i = 0; i < n; i++) m.add(tube([at(i / n), at((i + 0.5) / n), at((i + 1) / n)], 0.066, 7, { c: i % 2 ? b : k.a, gloss: 0.12 }, false))
  for (let i = 0; i < 4; i++) { const p = (t: number): V3 => [s * (0.05 + t * 0.09), -0.02 - t * 0.44, 0.25 + 0.07 * Math.sin(t * 2.6) + t * 0.03]; m.add(tube([p(i / 4), p((i + 0.5) / 4), p((i + 1) / 4)], 0.052, 6, { c: i % 2 ? b : k.a, gloss: 0.12 }, i === 3)) }
  return m
}
/** Everything of one club. `side`: 1 sits near the camera and has the sledge on the right, -1 the other one. */
export function dressing(k: Colors, other: Colors, seat: Seat, side: 1 | -1, fine: number): Mesh {
  const m = new Mesh(), one = shirt(seat, k, other, fine), c = SNOW.half + 0.16, [x, y, z] = SNOW.snowman
  for (let n = 0; n < SNOW.sledge.pile; n++) { const [px, py, pz, yaw] = inPile(n); m.place(one, [px * side, py, pz * side], yaw) }
  for (const s of [-1, 1]) m.place(flag(k, s + side * 2), [s * c, 0.03, side * c], s > 0 ? 0.3 : 2.85)
  m.place(scarf(k, side), [x, y, z], SNOW.turn)
  return m
}
