/**
 * A pawn of clay in one solid colour: a wide round foot, a body, and a head in a hood that leaves a small face free. Made here, without a file.
 * It looks toward +z. Each seat has its own top, so that sides differ in shape too: a quiff, two puffs, a bobble, a cap.
 */
import type { Seat } from '../../../contract.ts'
import { emblemAt } from '../../emblems.ts'
import { bright, type Colors } from '../../kit.ts'
import { ball, dim, linear, Mesh, smoothWay, tube, type V3 } from '../../mesh.ts'

const TAU = Math.PI * 2, SKIN = ['#e0a680', '#b97b52', '#d99a72', '#96623f'].map(linear), INK = linear('#1d181d')
export const PAWN = { radius: 0.43, height: 1.08 }
const HEAD: V3 = [0, 0.78, 0.01], R = 0.25
/** The face looks up a little, toward the camera. */
const UP = 0.62
const face = (az: number, el: number, r: number): V3 => { const x = Math.sin(az) * Math.cos(el), y = Math.sin(el), z = Math.cos(az) * Math.cos(el), c = Math.cos(UP), s = Math.sin(UP); return [HEAD[0] + x * r, HEAD[1] + (y * c + z * s) * r, HEAD[2] + (z * c - y * s) * r] }

/** `arms`: hands on the hips. */
export function pawn(seat: Seat, worn: Colors, fine: boolean, arms = false): Mesh {
  // Dark kits are a little darker here and light ones stay, so that two sides differ more from light to dark.
  const kit: Colors = bright(worn.a) > 0.3 ? worn : { ...worn, a: dim(worn.a, 0.68) }, m = new Mesh(), around = fine ? 24 : 12, same = kit.a.every((x, i) => Math.abs(x - kit.b[i]) < 0.02), second = same ? kit.trim : kit.b, main = { c: kit.a, gloss: 0.4 }
  // Radius, height, how open it is to the sky.
  const all: [number, number, number][] = [[0.4, 0, 0.5], [0.43, 0.03, 0.75], [0.432, 0.085, 1], [0.405, 0.125, 1], [0.34, 0.14, 0.95], [0.325, 0.148, 0.72], [0.3, 0.2, 0.8], [0.262, 0.3, 0.92], [0.222, 0.42, 0.95], [0.185, 0.52, 0.85], [0.13, 0.58, 0.6]]
  const line = fine ? all : all.filter((_, i) => ![1, 4, 8].includes(i)), nv = line.length - 1
  const s = (v: number, k: number) => { const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1); return line[i][k] + (line[i + 1][k] - line[i][k]) * (t - i) }
  m.skin(fine ? 40 : 20, nv, (u, v) => { const a = u * TAU, r = s(v, 0) * (1 + 0.008 * Math.sin(a * 2 + seat) + 0.005 * Math.sin(a * 5)); return [Math.cos(a) * r, s(v, 1), Math.sin(a) * r] }, { look: (_u, v) => ({ ...main, sky: s(v, 2) }), uv: (u, v, p) => [u * 2.2, p[1] * 1.1 + v * 0.5] })
  // A scarf in the second colour is the only stripe.
  m.add(tube(Array.from({ length: around + 1 }, (_, i) => { const a = (i / around) * TAU; return [Math.cos(a) * 0.15, 0.555 + 0.012 * Math.sin(a), Math.sin(a) * 0.15] as V3 }), 0.05, fine ? 8 : 5, { c: second, gloss: 0.3, sky: 0.85 }, false))
  m.place(ball(R, fine ? 10 : 6, main), HEAD)
  // The face: a small round window in the hood with a rolled edge. The relief repeats so closely there that only its flat mean is left.
  const wide = 0.68, nu = fine ? 26 : 14
  m.skin(nu, 3, (u, v) => { const a = u * TAU, q = wide * (1 - v); return face(Math.cos(a) * q, Math.sin(a) * q, R * (1.015 + 0.03 * v)) }, { look: () => ({ c: SKIN[seat], gloss: 0.35 }), uv: (_u, _v, p) => [p[0] * 300, p[1] * 300], flip: true })
  m.add(tube(Array.from({ length: nu + 1 }, (_, i) => { const a = (i / nu) * TAU; return face(Math.cos(a) * wide, Math.sin(a) * wide, R * 1.02) }), 0.024, fine ? 7 : 4, { c: dim(kit.a, 0.86), gloss: 0.4 }, false))
  for (const e of [-1, 1]) m.place(ball(0.036, fine ? 6 : 4, { c: INK, gloss: 1 }), face(e * 0.27, 0.12, R * 1.06))
  m.add(tube([-1, -0.5, 0, 0.5, 1].map((t) => face(t * 0.24, -0.24 + 0.1 * t * t, R * 1.045)), 0.0135, fine ? 5 : 3, { c: linear('#6d2b28'), gloss: 0.5 }))
  const lump = (r: number, p: V3, c = kit.a) => m.place(ball(r, fine ? 7 : 4, { c, gloss: 0.4 }), p)
  if (seat === 0) { lump(0.095, [0.05, 1.015, 0]); lump(0.075, [-0.03, 1.065, 0.01]); lump(0.048, [-0.1, 1.08, 0.015]) }
  else if (seat === 1) { lump(0.115, [-0.215, 0.955, -0.05]); lump(0.115, [0.215, 0.955, -0.05]) }
  else if (seat === 2) lump(0.1, [0, 1.06, -0.02])
  else m.skin(fine ? 24 : 12, 2, (u, v) => { const a = u * TAU; return [Math.cos(a) * (0.2 + 0.13 * v), 0.94 - 0.03 * v, Math.sin(a) * (0.2 + 0.13 * v) - 0.02] }, { look: () => main, flip: true })
  if (arms) for (const e of [-1, 1]) m.add(tube(smoothWay([[e * 0.13, 0.54, 0], [e * 0.26, 0.47, 0.01], [e * 0.3, 0.38, 0.03], [e * 0.2, 0.31, 0.09]], fine ? 4 : 2), (t) => 0.05 - 0.008 * t, fine ? 8 : 5, main))
  coin(m, { ...kit, mark: bright(kit.a) > 0.08 ? dim(kit.a, 0.72) : dim(kit.mark, 0.5) }, TAU / 4, PAWN.radius + 0.022, fine)
  return calm(m)
}
/** A coin of clay that leans on the rim, so that it looks up at the camera. */
function coin(m: Mesh, kit: Colors, angle: number, out: number, fine: boolean) {
  const r = 0.118, lean = 0.66, nu = fine ? 18 : 10, one = new Mesh(), line: [number, number][] = fine ? [[0.9, -0.04], [1.04, 0.004], [0.99, 0.022], [0.86, 0.018], [0.82, 0.01], [0, 0.014]] : [[1.02, 0.0], [0.94, 0.02], [0.82, 0.012], [0, 0.014]], nv = line.length - 1
  one.skin(nu, nv, (u, v) => { const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, a = u * TAU, q = (line[i][0] + (line[i + 1][0] - line[i][0]) * f) * r; return [Math.cos(a) * q, line[i][1] + (line[i + 1][1] - line[i][1]) * f, Math.sin(a) * q] }, {
    seams: true, part: (_u, v) => (v * nv > nv - 1 ? 1 : 0), look: (_u, v) => ({ c: v * nv > nv - 1 ? kit.a : kit.mark, gloss: 0.5 }), uv: (_u, _v, p) => [p[0] + 3, p[2]],
    em: (_u, _v, p, part) => (part ? emblemAt(kit.emblem, 0.5 + p[0] / (r * 1.66), 0.5 + p[2] / (r * 1.66)) : [0, 0]),
  })
  const C = Math.cos(lean), S = Math.sin(lean), a = TAU / 4 - angle, c = Math.cos(a), s = Math.sin(a), turn = (p: V3): V3 => { const y = p[1] * C - p[2] * S, z = p[1] * S + p[2] * C; return [p[0] * c + z * s, y, -p[0] * s + z * c] }, far = out - 0.022
  m.add(one, (p) => { const q = turn(p); return [q[0] + Math.cos(angle) * far, q[1] + 0.112, q[2] + Math.sin(angle) * far] }, turn)
}
const EMPTY = emblemAt('lizard', 0.03, 0.03)
/** Makes the relief weaker on skin and shirts, so that a face stays smooth. A place in the picture of the emblems does that, and this one is empty. */
function calm(m: Mesh): Mesh { for (let i = 0; i < m.em.length; i += 2) if (m.em[i] === 0) [m.em[i], m.em[i + 1]] = EMPTY; return m }
