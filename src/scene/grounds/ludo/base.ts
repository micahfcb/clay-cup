/** The foot of a runner: a low puck in kit colours. Each seat has its own outline: round, eight sides, square, three sides. */
import type { Seat } from '../../../contract.ts'
import { emblemAt } from '../../emblems.ts'
import type { Colors } from '../../kit.ts'
import { dim, Mesh, type V3 } from '../../mesh.ts'
import { FOOT } from '../chess/zones.ts'

const TAU = Math.PI * 2
/** [sides, distance of a side, distance of a corner, angle of a corner] */
const SHAPE: [number, number, number, number][] = [[0, 1, 1, 0], [8, 0.975, 1.02, TAU / 16], [4, 0.87, 1.13, TAU / 8], [3, 0.76, 1.24, -TAU / 4]]
export const FOOT_RADIUS = 0.345
export function outline(seat: Seat, a: number): number {
  const [n, side, corner, turn] = SHAPE[seat]; if (!n) return 1 + 0.008 * Math.sin(a * 2 + 1) + 0.006 * Math.sin(a * 5)
  const step = TAU / n, t = ((((a - turn) % step) + step) % step) - step / 2, flat = side / Math.cos(t), k = n === 3 ? 0.22 : 0.07, h = Math.max(k - Math.abs(flat - corner), 0) / k
  return Math.min(flat, corner) - (h * h * k) / 4
}
export function base(seat: Seat, kit: Colors, fine: boolean): Mesh {
  const m = new Mesh(), R = FOOT_RADIUS, stripes = kit.pattern === 'stripes' || kit.pattern === 'sash', same = kit.a.every((x, i) => Math.abs(x - kit.b[i]) < 0.02), n = 24, per = fine ? 3 : 2, H = FOOT
  const all: [number, number, number][] = [[0.93, 0, 0], [0.99, 0.022, 0], [1.005, 0.05, 0], [0.985, 0.082, 0], [0.925, 0.106, 0], [0.88, 0.11, 1], [0.855, 0.126, 1], [0.8, 0.128, 1], [0.77, 0.114, 2], [0.66, H - 0.012, 2], [0, H, 2]]
  const line = fine ? all : all.filter((_, i) => ![1, 4, 6, 9].includes(i)), nv = line.length - 1
  const at = (u: number, v: number): V3 => {
    const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, a = u * TAU, s = (k: number) => line[i][k] + (line[i + 1][k] - line[i][k]) * f
    let r = s(0) * R * outline(seat, a); const y = s(1), cell = (((u * n) % 1) + 1) % 1, seam = Math.min(cell, 1 - cell), groove = Math.exp(-((seam / 0.1) ** 2)), side = Math.min(1, Math.max(0, (0.108 - y) * 30))
    if (stripes && fine && line[i][2] === 0) r += R * side * (0.02 * Math.sin(Math.PI * cell) - 0.03 * groove)
    return [Math.cos(a) * r, y + 0.004 * Math.sin(a * 3 + seat) * Math.min(y * 8, 1), Math.sin(a) * r]
  }
  const color = (u: number, v: number): V3 => {
    const zone = line[Math.min(Math.floor(v * nv), nv - 1)][2], k = Math.floor(u * n + 1e-6), y = at(u, v)[1]
    if (zone === 1) return kit.mark
    if (zone === 2) return dim(kit.a, 0.86)
    if (stripes) return same ? (k % 4 === 0 ? kit.trim : kit.a) : (k >> 1) % 2 ? kit.b : kit.a
    if (kit.pattern === 'halves') return k < 6 || k >= 18 ? kit.b : kit.a
    if (kit.pattern === 'hoop') return y > 0.03 && y < 0.09 ? kit.b : kit.a
    return y > 0.034 && y < 0.09 ? kit.mark : kit.a
  }
  m.skin(n * per, nv, at, { seams: true, look: (u, v) => ({ c: color(u, v), gloss: 0.42 }), part: (_u, v) => (line[Math.min(Math.floor(v * nv), nv - 1)][2] === 2 ? 1 : 0), uv: (u, _v, p, part) => (part ? [p[0] * 1.2, p[2] * 1.2] : [u * TAU * R * 1.2, p[1] * 1.2]) })
  // A runner looks any way, so a coin with the emblem leans on every side.
  const spots = seat === 3 ? [TAU / 4, TAU / 4 + TAU / 3, TAU / 4 - TAU / 3] : [0, 1, 2, 3].map((i) => (i * TAU) / 4)
  for (const a of spots) coin(m, kit, a, R * outline(seat, a), fine)
  return m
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
export function calm(m: Mesh): Mesh { for (let i = 0; i < m.em.length; i += 2) if (m.em[i] === 0) [m.em[i], m.em[i + 1]] = EMPTY; return m }
