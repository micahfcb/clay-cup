/** What wears the kit of a club: towels with numbers beside the pits, a goal with its net and cloth, and corner flags. */
import type { Seat } from '../../../contract.ts'
import { emblemAt } from '../../emblems.ts'
import { bright, type Colors } from '../../kit.ts'
import { ball, linear, Mesh, mixed, tube, type Look, type V3 } from '../../mesh.ts'
import { strongest } from './ball.ts'
import type { Label } from './digits.ts'
import { BEACH, middle } from './layout.ts'

const CREAM = linear('#f8efdc'), INK = linear('#2a2530'), STRING: Look = { c: linear('#fbf6ea'), gloss: 0.2 }
/** Numbers are always light on dark or dark on light, whatever the club. */
export const ink = (k: Colors): V3 => (bright(k.a) > 0.22 ? INK : CREAM)
const same = (a: V3, b: V3) => a.every((x, i) => Math.abs(x - b[i]) < 0.03)

/** A towel: kit bands at both ends, one calm field for the number. Seat 0 has round corners, the others cut ones. */
function towel(k: Colors, seat: Seat, w: number, d: number, seed: number): Mesh {
  const m = new Mesh(), us = [0, 0.012, 0.055, 0.1, 0.148, 0.18, 0.34, 0.5, 0.66, 0.82, 0.852, 0.9, 0.945, 0.988, 1], vs = [0, 0.03, 0.15, 0.3, 0.5, 0.7, 0.85, 0.97, 1], b = same(k.a, k.b) ? k.trim : k.b
  const band = (u: number): V3 => { const e = Math.min(u, 1 - u); if (e > 0.18) return k.a; if (e > 0.148) return k.trim; const i = e < 0.055 ? 0 : e < 0.1 ? 1 : 2; return k.pattern === 'stripes' || k.pattern === 'sash' ? (i % 2 ? k.a : b) : k.pattern === 'plain' ? (i === 1 ? k.mark : k.a) : k.pattern === 'halves' ? (u < 0.5 ? b : k.a) : i === 1 ? k.a : b }
  const corner = 0.13
  m.skin(us.length - 1, vs.length - 1, (u, v) => {
    const U = Math.min(Math.max(u, 0), 1), V = Math.min(Math.max(v, 0), 1), z = (V * 2 - 1) * d, near = Math.max(corner - (d - Math.abs(z)), 0), x0 = U * 2 - 1
    const x = x0 * (w - Math.abs(x0) ** 4 * (seat === 0 ? corner - Math.sqrt(Math.max(corner ** 2 - near ** 2, 0)) : near)), e = Math.min(U * 2 * w, (1 - U) * 2 * w, V * 2 * d, (1 - V) * 2 * d)
    return [x + 0.012 * Math.sin(z * 9 + seed), (e < 0.008 ? -0.03 : 0.045) + 0.011 * Math.sin(x * 7 + seed * 2 + z * 3) + 0.008 * Math.sin(z * 12 + seed) + 0.03 * Math.max(0, Math.sin(seed * 3)) * Math.max(0, x0 - 0.8) * 5 * Math.max(0, V - 0.6), z + 0.012 * Math.sin(x * 8 + seed)]
  }, { us, vs, seams: true, look: (u, v) => ({ c: band(u), gloss: 0.12, sky: Math.min(u, 1 - u, v, 1 - v) < 0.02 ? 0.6 : 1 }) })
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const z = ((i + 0.5) / 8 - 0.5) * 2 * (d - 0.1), a = Math.sin(i * 5 + seed) * 0.03; m.add(tube([[s * (w - 0.02), 0.035, z], [s * (w + 0.035), 0.03, z + a * 0.5], [s * (w + 0.085), 0.014, z + a]], 0.014, 4, { c: k.trim, gloss: 0.1 }, false)) }
  return m
}
/** The cloth on the roof of a goal: the emblem above, the number below. */
function banner(k: Colors, seat: Seat): Mesh {
  const { w, d } = BEACH.banner, m = new Mesh(), us = [0, 0.02, 0.09, 0.25, 0.5, 0.75, 0.91, 0.98, 1], vs = [0, 0.02, 0.07, 0.16, 0.25, 0.34, 0.43, 0.515, 0.55, 0.7, 0.85, 0.94, 0.98, 1], b = same(k.a, k.b) ? k.trim : k.b
  const E = 0.33, mid: [number, number] = [0, -d + 0.09 + E + 0.02], inside = (u: number, v: number) => v > 0.07 && v < 0.515 && u > 0.09 && u < 0.91
  return m.skin(us.length - 1, vs.length - 1, (u, v) => { const U = Math.min(Math.max(u, 0), 1), V = Math.min(Math.max(v, 0), 1), x = (U * 2 - 1) * w, z = (V * 2 - 1) * d, e = Math.min(U, 1 - U, V, 1 - V), cut = seat === 0 ? 0 : Math.max(0, 0.16 - (d - Math.abs(z))); return [x * (1 - cut / w * Math.abs(U * 2 - 1) ** 3), (e < 0.01 ? -0.04 : 0.02) - 0.05 * Math.abs(U * 2 - 1) ** 3 - 0.02 * Math.cos(z * 10), z] },
    { us, vs, seams: true, look: (u, v) => ({ c: v < 0.02 || v > 0.94 || u < 0.02 || u > 0.98 ? k.trim : v > 0.515 && v < 0.55 ? k.trim : u < 0.09 || u > 0.91 ? b : k.a, gloss: 0.14 }), part: (u, v) => (inside(u, v) ? 1 : 0), em: (_u, _v, p, part) => (part ? emblemAt(k.emblem, 0.5 + (p[0] - mid[0]) / (E * 2.08), 0.5 + (p[2] - mid[1]) / (E * 2.08)) : [0, 0]) })
}
/** A square cloth with a large emblem: how a club looks in the menus of this game. */
export function pennant(k: Colors, seat: Seat): Mesh {
  const w = 0.6, m = new Mesh(), us = [0, 0.02, 0.07, 0.12, 0.17, 0.35, 0.5, 0.65, 0.83, 0.88, 0.93, 0.98, 1], vs = [0, 0.02, 0.06, 0.17, 0.35, 0.5, 0.65, 0.83, 0.94, 0.98, 1], b = same(k.a, k.b) ? k.trim : k.b, E = 0.4
  return m.skin(us.length - 1, vs.length - 1, (u, v) => { const U = Math.min(Math.max(u, 0), 1) * 2 - 1, V = Math.min(Math.max(v, 0), 1) * 2 - 1, e = 1 - Math.max(Math.abs(U), Math.abs(V)), cut = Math.max(0, Math.abs(V) - 0.72) * w, x = U * (w - (seat === 0 ? cut * cut * 3 : cut) * Math.abs(U) ** 3); return [x, (e < 0.02 ? -0.03 : 0.05) + 0.014 * Math.sin(x * 9 + V * 2) + 0.01 * Math.sin(V * 8), V * w] },
    { us, vs, seams: true, look: (u, v) => { const e = Math.min(u, 1 - u), i = e < 0.07 ? 0 : e < 0.12 ? 1 : 2; return { c: Math.min(v, 1 - v) < 0.06 || (e < 0.02) ? k.trim : e < 0.17 ? (i % 2 ? k.a : b) : k.a, gloss: 0.14 } }, part: (u, v) => (Math.min(u, 1 - u) > 0.17 && Math.min(v, 1 - v) > 0.06 ? 1 : 0), em: (_u, _v, p, part) => (part ? emblemAt(k.emblem, 0.5 + p[0] / (E * 2.05), 0.5 + p[2] / (E * 2.05)) : [0, 0]) })
}
/** A beach goal that opens toward the middle. `s` is 1 on the right and -1 on the left. */
function goal(k: Colors, s: number): Mesh {
  const g = BEACH.goal, m = new Mesh(), tone = strongest(k), top = g.line + g.roof, H = g.tall, at = (x: number, y: number, z: number): V3 => [s * x, y, z]
  const banded = (a: V3, b: V3, n: number, r: number) => { for (let i = 0; i < n; i++) { const p = (t: number) => mixed(a, b, t), c = i % 2 ? CREAM : tone; m.add(tube([p(i / n), p((i + 0.5) / n), p((i + 1) / n)], i % 2 ? r : r * 1.07, 9, { c, gloss: 0.55 }, i === 0 || i === n - 1)) } }
  for (const z of [-g.half, g.half]) {
    banded(at(g.line, -0.05, z), at(g.line, H, z), 5, 0.062)
    m.add(tube([at(g.line, H, z), at(top, H - 0.02, z), at(top + 0.06, H - 0.07, z), at(g.back, 0, z)], 0.034, 7, { c: CREAM, gloss: 0.5 }))
    m.place(ball(0.08, 6, { c: k.trim, gloss: 0.9 }), at(g.line, H + 0.02, z))
  }
  banded(at(g.line, H, -g.half), at(g.line, H, g.half), 13, 0.062)
  m.add(tube([at(g.back, 0.015, -g.half), at(g.back, 0.02, 0), at(g.back, 0.015, g.half)], 0.03, 6, { c: CREAM, gloss: 0.5 }))
  // The net hangs a little between its bars.
  const sag = (z: number) => 0.045 * (1 - (z / g.half) ** 2), over = (t: number, z: number): V3 => (t < 0.5 ? at(g.line + g.roof * t * 2, H - sag(z) * Math.sin(Math.PI * t * 2) * 1.6 - 0.01, z) : at(top + (g.back - top) * (t - 0.5) * 2 + sag(z) * Math.sin(Math.PI * (t - 0.5) * 2) * 2, H * (1 - (t - 0.5) * 2), z)), r = 0.0125
  for (let i = 1; i < 14; i++) { const z = -g.half + (i / 14) * g.half * 2; m.add(tube([0, 0.25, 0.5, 0.75, 1].map((t) => over(t, z + 0.02 * Math.sin(i * 3 + t * 7))), r, 3, STRING, false)) }
  for (const t of [0.13, 0.26, 0.38, 0.5, 0.65, 0.8]) m.add(tube(Array.from({ length: 7 }, (_, i) => over(t, -g.half + (i / 6) * g.half * 2)), t === 0.5 ? r * 1.6 : r, 3, STRING, false))
  for (const z of [-g.half, g.half]) {
    const edge = (y: number) => top + (g.back - top) * (1 - y / H)
    for (const y of [0.2, 0.42, 0.64, 0.84]) m.add(tube([at(g.line, y, z), at((g.line + edge(y)) / 2, y - 0.03, z + 0.01), at(edge(y), y, z)], r, 3, STRING, false))
    for (let i = 1; i < 6; i++) { const x = g.line + (i / 6) * (g.back - g.line), y = x > top ? H * (1 - (x - top) / (g.back - top)) : H; m.add(tube([at(x, 0.01, z), at(x + 0.01, y / 2, z), at(x, y, z)], r, 3, STRING, false)) }
  }
  return m
}
function flag(k: Colors, seed: number): Mesh {
  const m = new Mesh(), H = 0.98, b = same(k.a, k.b) ? k.trim : k.b
  m.add(tube([[0, -0.06, 0], [0.012, H / 2, 0], [0, H, 0]], 0.026, 6, { c: CREAM, gloss: 0.5 })); m.place(ball(0.045, 5, { c: linear('#e0a63e'), gloss: 0.8, metal: 1 }), [0, H + 0.02, 0])
  for (const flip of [false, true]) m.skin(6, 4, (u, v) => { const y = H - 0.03 - v * 0.36, w = 0.06 * Math.sin(u * 5 + seed) * u; return [0.02 + u * 0.5, y + (v - 0.5) * u * 0.16 - u * 0.05, w + (flip ? -0.012 : 0.012)] }, { seams: true, flip: !flip, look: (u, v) => ({ c: k.pattern === 'hoop' ? (v > 0.25 && v < 0.75 ? b : k.a) : (k.pattern === 'halves' ? v > 0.5 : Math.floor(u * 3) % 2) ? b : k.a, gloss: 0.15, sky: 0.9 }) })
  return m
}

/** Everything of one club. `side`: 1 plays near the camera and has the goal on the right, -1 the other one. */
export function dressing(k: Colors, seat: Seat, side: 1 | -1): Mesh {
  const m = new Mesh(), t = BEACH.towel, b = BEACH.banner, g = BEACH.goal
  for (let i = 0; i < 6; i++) { const [x] = middle(i); m.place(towel(k, seat, t.w, t.d, i * 1.7 + seat * 3), [x, 0, t.z * side], 0.035 * Math.sin(i * 4.1 + seat)) }
  m.add(goal(k, side)); m.place(banner(k, seat), [b.x * side, g.tall + 0.07, b.z])
  for (const z of [-1, 1]) m.place(flag(k, z + side), [g.line * side + side * 0.02, 0, z * (BEACH.half[1] - 0.06)], side > 0 ? 0.35 : 2.8)
  for (let i = 0; i < m.nor.length; i++) if (!Number.isFinite(m.nor[i])) m.nor[i] = 0
  return m
}
/** Places of the 14 numbers, by place on the screen: 0 to 5 near, 6 right goal, 7 to 12 far, 13 left goal. */
export const LABELS: Label[] = Array.from({ length: 14 }, (_, c) => {
  const [x] = middle(c), b = BEACH.banner
  return c === 6 || c === 13 ? { at: [Math.sign(x) * b.x, BEACH.goal.tall + 0.1, b.z + 0.36], size: 0.335 } : { at: [x, 0.045, c < 6 ? BEACH.towel.z : -BEACH.towel.z], size: 0.365 }
})
