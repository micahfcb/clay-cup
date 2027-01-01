/** The base of a figure: a low puck in kit colours with a rolled ring, and a badge with the emblem on the front and the back. */
import type { Seat } from '../../../contract.ts'
import { emblemAt } from '../../emblems.ts'
import type { Colors } from '../../kit.ts'
import { dim, Mesh, type V3 } from '../../mesh.ts'
import { FOOT } from './zones.ts'

const TAU = Math.PI * 2
/** `shade`: a little less than the base, because the shade is one column and the figures are slimmer than their base. */
export const BASE = { radius: 0.345, shade: 0.3 }
/** Seat 0 is round. Seat 1 has eight sides with a side to the front. */
function outline(seat: Seat, a: number): number {
  if (seat === 0) return 1 + 0.008 * Math.sin(a * 2 + 1) + 0.006 * Math.sin(a * 5)
  const step = TAU / 8, t = (((a % step) + step) % step) - step / 2
  return Math.min(Math.cos(step / 2) / Math.cos(t), 0.985) * 1.06
}
export function base(seat: Seat, kit: Colors, fine: boolean): Mesh {
  const m = new Mesh(), R = BASE.radius, stripes = kit.pattern === 'stripes' || kit.pattern === 'sash', same = kit.a.every((x, i) => Math.abs(x - kit.b[i]) < 0.02), n = 16, per = fine ? 4 : 2, H = FOOT
  // [radius, height, zone]: 0 rim, 1 rolled ring, 2 top.
  const all: [number, number, number][] = [[0.93, 0, 0], [0.99, 0.022, 0], [1.005, 0.05, 0], [0.985, 0.082, 0], [0.925, 0.106, 0], [0.88, 0.11, 1], [0.855, 0.126, 1], [0.815, 0.128, 1], [0.785, 0.114, 2], [0.68, H - 0.012, 2], [0.45, H - 0.002, 2], [0, H, 2]]
  const line = fine ? all : all.filter((_, i) => ![1, 4, 6, 9, 10].includes(i)), nv = line.length - 1
  const at = (u: number, v: number): V3 => {
    const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, a = u * TAU + (seat ? TAU / 16 : 0), s = (k: number) => line[i][k] + (line[i + 1][k] - line[i][k]) * f
    let r = s(0) * R * (1 + (outline(seat, a) - 1) * (s(0) > 0.84 ? 1 : 0.6)); const y = s(1)
    const cell = (((u * n) % 1) + 1) % 1, seam = Math.min(cell, 1 - cell), groove = Math.exp(-((seam / 0.1) ** 2)), side = Math.min(1, Math.max(0, (0.108 - y) * 30))
    if (stripes && fine && line[i][2] === 0) r += R * side * (0.02 * Math.sin(Math.PI * cell) - 0.035 * groove)
    return [Math.cos(a) * r, y + 0.004 * Math.sin(a * 3 + seat) * Math.min(y * 8, 1) * s(0), Math.sin(a) * r]
  }
  const color = (u: number, v: number): V3 => {
    const zone = line[Math.min(Math.floor(v * nv), nv - 1)][2], k = Math.floor(u * n + 1e-6), y = at(u, v)[1]
    if (zone === 1) return kit.mark
    if (zone === 2) return dim(kit.a, 0.9)
    if (stripes) return same ? (k % 4 === 0 ? kit.trim : kit.a) : k % 2 ? kit.b : kit.a
    if (kit.pattern === 'halves') return k < 4 || k >= 12 ? kit.b : kit.a
    if (kit.pattern === 'hoop') return y > 0.03 && y < 0.09 ? kit.b : kit.a
    return y > 0.034 && y < 0.09 ? kit.mark : kit.a
  }
  m.skin(n * per, nv, at, { seams: true, look: (u, v) => ({ c: color(u, v), gloss: 0.42 }), part: (_u, v) => (line[Math.min(Math.floor(v * nv), nv - 1)][2] === 2 ? 1 : 0), uv: (u, _v, p, part) => (part ? [p[0] * 1.2, p[2] * 1.2] : [u * TAU * R * 1.2, p[1] * 1.2]) })
  for (const s of [1, -1]) badge(m, kit, s, fine)
  return m
}
/** A coin of clay that leans on the rim, so that it looks up at the camera. */
function badge(m: Mesh, kit: Colors, s: number, fine: boolean) {
  const r = 0.122, lean = 0.74, c: V3 = [0, 0.118, s * 0.318], nu = fine ? 20 : 12, one = new Mesh()
  const line: [number, number][] = fine ? [[0.9, -0.05], [1.04, 0.004], [0.99, 0.022], [0.9, 0.02], [0.84, 0.01], [0, 0.014]] : [[0.9, -0.05], [1.02, 0.018], [0.86, 0.014], [0, 0.014]], nv = line.length - 1
  one.skin(nu, nv, (u, v) => { const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, a = u * TAU, q = (line[i][0] + (line[i + 1][0] - line[i][0]) * f) * r; return [Math.cos(a) * q, line[i][1] + (line[i + 1][1] - line[i][1]) * f, Math.sin(a) * q] }, {
    seams: true, part: (_u, v) => (v * nv > nv - 1 ? 1 : 0), look: (_u, v) => ({ c: v * nv > nv - 1 ? kit.a : kit.mark, gloss: 0.5 }), uv: (_u, _v, p) => [p[0] + 3, p[2]],
    em: (_u, _v, p, part) => (part ? emblemAt(kit.emblem, 0.5 + p[0] / (r * 1.72), 0.5 + p[2] / (r * 1.72)) : [0, 0]),
  })
  const C = Math.cos(lean), S = Math.sin(lean), turn = (p: V3): V3 => { const y = p[1] * C - p[2] * S, z = p[1] * S + p[2] * C; return s > 0 ? [p[0], y, z] : [-p[0], y, -z] }
  m.add(one, (p) => { const q = turn(p); return [q[0], q[1] + c[1], q[2] + c[2]] }, turn)
}
