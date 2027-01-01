/** What wears the kit of a club on the snow: a pile of shirts on a sledge, a cloth with their number, and one half of the snowman's scarf. */
import type { Seat } from '../../../contract.ts'
import type { Colors } from '../../kit.ts'
import { Mesh, mixed, tube, type V3 } from '../../mesh.ts'
import type { Label } from '../mancala/digits.ts'
import { SNOW } from './layout.ts'
import { shirt, SHIRT } from './shirt.ts'

const same = (a: V3, b: V3) => a.every((x, i) => Math.abs(x - b[i]) < 0.03)
const second = (k: Colors) => (same(k.a, k.b) ? k.trim : k.b)
/** Place and turn of the n-th shirt in the pile of seat 0. */
export const inPile = (n: number): [number, number, number, number] => [SNOW.sledge.x + 0.03 * Math.sin(n * 4.1), SNOW.sledge.tall + n * (SHIRT.height - 0.012), SNOW.sledge.z + 0.04 * Math.cos(n * 2.7), 0.06 + 0.13 * Math.sin(n * 2.3)]
/** A cloth in the colour of the side, for the number of its shirts. */
function cloth(k: Colors, seat: Seat): Mesh {
  const { w, d } = SNOW.count, us = [0, 0.02, 0.07, 0.3, 0.5, 0.7, 0.93, 0.98, 1], vs = [0, 0.025, 0.09, 0.3, 0.5, 0.7, 0.91, 0.975, 1], cut = 0.14
  return new Mesh().skin(us.length - 1, vs.length - 1, (u, v) => { const U = Math.min(Math.max(u, 0), 1) * 2 - 1, V = Math.min(Math.max(v, 0), 1) * 2 - 1, near = Math.max(cut - (d - Math.abs(V) * d), 0), x = U * (w - Math.abs(U) ** 4 * (seat === 0 ? cut - Math.sqrt(Math.max(cut ** 2 - near ** 2, 0)) : near)), e = 1 - Math.max(Math.abs(U), Math.abs(V)); return [x, (e < 0.01 ? 0 : 0.13) + 0.008 * Math.sin(x * 8 + V * 3), V * d] },
    { us, vs, seams: true, look: (u, v) => ({ c: Math.min(u, 1 - u) < 0.07 || Math.min(v, 1 - v) < 0.09 ? mixed(k.a, k.mark, 0.85) : k.a, gloss: 0.15 }) })
}
/** One side of the scarf: half of the ring around the neck, and an end that hangs down. */
function scarf(k: Colors, s: 1 | -1): Mesh {
  const m = new Mesh(), n = 6, b = second(k), at = (t: number): V3 => { const a = Math.PI / 2 - s * t * Math.PI; return [Math.cos(a) * 0.235, 0.02 * Math.sin(a * 2), Math.sin(a) * 0.235] }
  for (let i = 0; i < n; i++) m.add(tube([at(i / n), at((i + 0.5) / n), at((i + 1) / n)], 0.066, 7, { c: i % 2 ? b : k.a, gloss: 0.12 }, false))
  for (let i = 0; i < 4; i++) { const p = (t: number): V3 => [s * (0.05 + t * 0.09), -0.02 - t * 0.44, 0.25 + 0.07 * Math.sin(t * 2.6) + t * 0.03]; m.add(tube([p(i / 4), p((i + 0.5) / 4), p((i + 1) / 4)], 0.052, 6, { c: i % 2 ? b : k.a, gloss: 0.12 }, i === 3)) }
  return m
}
/** Everything of one club. Seat 0 is left and seat 1 right, also when the board is turned, as their names are. */
export function dressing(k: Colors, other: Colors, seat: Seat, fine: number): Mesh {
  const m = new Mesh(), s = seat === 0 ? -1 : 1, [x, y, z] = SNOW.snowman, { pile } = SNOW.sledge
  for (let n = 0; n < pile; n++) { const [px, py, pz, yaw] = inPile(n); m.place(shirt(seat, k, other, fine, n === pile - 1), [px * s, py, pz], yaw) }
  m.place(cloth(k, seat), [SNOW.count.x * s, 0.1, SNOW.count.z]).place(scarf(k, s), [x, y, z], SNOW.turn)
  return m
}
/** Places of the two numbers. */
export const LABELS: Label[] = [-1, 1].map((s) => ({ at: [SNOW.count.x * s, 0.235, SNOW.count.z], size: SNOW.count.size }))
