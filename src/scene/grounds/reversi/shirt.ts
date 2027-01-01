/**
 * A shirt with two sides. On the board it is one field of the main colour of its side, so that 64 of them read at once as
 * yours and mine. Only the collar and thin cuffs have another colour. The back wears the other kit and is seen when it turns over.
 * Seat 0: round hem, round neck. Seat 1: straight hem with cut corners, wide sleeves, pointed neck.
 * The shirt on top of a pile and the one in the menus also carry the kit pattern and a badge (`full`).
 */
import type { Seat } from '../../../contract.ts'
import { emblemAt } from '../../emblems.ts'
import type { Colors } from '../../kit.ts'
import { add, dim, Mesh, tube, type Look, type V3 } from '../../mesh.ts'

export const SHIRT = { radius: 0.44, height: 0.15 }
const TAU = Math.PI * 2, LOW = 0.062, TOP = 0.148, OUT = 0.01
const same = (a: V3, b: V3) => a.every((x, i) => Math.abs(x - b[i]) < 0.03)
type Flat = (u: number, v: number) => [number, number]

/** A soft slab over a bent rectangle. `us` and `vs` are its lines. */
function slab(m: Mesh, shape: Flat, us: number[], vs: number[], size: [number, number], paint: (u: number, v: number) => V3, groove: (u: number) => number, top = TOP) {
  const c = (x: number) => Math.min(Math.max(x, 0), 1), edge = (d: number) => { const k = c(d / 0.055); return Math.sqrt(1 - (1 - k) ** 2) }
  m.skin(us.length - 1, vs.length - 1, (u, v) => {
    const U = c(u), V = c(v), [x, z] = shape(U, V), e = Math.min(U, 1 - U) * size[0], f = Math.min(V, 1 - V) * size[1]
    return [x, LOW - 0.008 + (top - LOW + 0.008) * edge(e) * edge(f) - groove(U) * edge(f) + 0.006 * Math.sin(x * 11 + z * 7), z]
  }, { us, vs, seams: true, look: (u, v) => ({ c: paint(u, v), gloss: 0.3, sky: Math.min(u, 1 - u) * size[0] < 0.012 || Math.min(v, 1 - v) * size[1] < 0.012 ? 0.6 : 1 }) })
}
/** The layer below: an edge that stands out, and a closed back. */
function lining(m: Mesh, shape: Flat, n: [number, number], look: Look, back: V3) {
  const loop: [number, number][] = [], [a, b] = n
  for (let i = 0; i < a; i++) loop.push(shape(i / a, 0)); for (let i = 0; i < b; i++) loop.push(shape(1, i / b)); for (let i = 0; i < a; i++) loop.push(shape(1 - i / a, 1)); for (let i = 0; i < b; i++) loop.push(shape(0, 1 - i / b))
  const N = loop.length, mid: V3 = [0, 0, 0]; for (const p of loop) { mid[0] += p[0] / N; mid[2] += p[1] / N }
  const out = loop.map((p, i) => { const q = loop[(i + N - 1) % N], r = loop[(i + 1) % N], dx = r[0] - q[0], dz = r[1] - q[1], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l] as [number, number] })
  const rows = [[0, 0.004, -0.6, 0.5], [OUT, 0.026, 0.1, 0.8], [OUT * 0.75, LOW - 0.004, 0.9, 1], [-0.03, LOW, 1, 0.7]].map(([o, y, up, sky]) => loop.map((p, i) => m.point([p[0] + out[i][0] * o, y, p[1] + out[i][1] * o], ((l) => [out[i][0] / l, up / l, out[i][1] / l] as V3)(Math.hypot(1, up)), { ...look, sky }, [p[0] * 0.46, (p[1] + y) * 0.46])))
  for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < N; i++) { const j = (i + 1) % N; m.idx.push(rows[r][i], rows[r + 1][j], rows[r][j], rows[r][i], rows[r + 1][i], rows[r + 1][j]) }
  const under: Look = { c: back, gloss: 0.3, sky: 0.9 }, base = loop.map((p) => m.point([p[0], 0.004, p[1]], [0, -1, 0], under)), c = m.point([mid[0], 0.004, mid[2]], [0, -1, 0], under); for (let i = 0; i < N; i++) m.idx.push(c, base[i], base[(i + 1) % N])
}

export function shirt(seat: Seat, k: Colors, other: Colors, fine = 1, full = false): Mesh {
  const m = new Mesh(), round = seat === 0, rich = fine > 0.9, b = same(k.a, k.b) ? k.trim : k.b, low: Look = { c: dim(k.a, 0.5), gloss: 0.3 }, striped = full && k.pattern === 'stripes' && !same(k.a, k.b)
  const W = round ? 0.315 : 0.325, body: Flat = (u, v) => {
    const x = u * 2 - 1, waist = 1 - 0.04 * Math.sin(Math.PI * v), cut = round ? 0 : Math.max(0, v - 0.8) * 0.6
    const up = -0.4 + 0.05 * Math.abs(x) ** 1.6, down = round ? 0.44 - 0.085 * x * x : 0.41
    return [x * (W * waist - cut * Math.abs(x) ** 3), up + (down - up) * v]
  }
  const stripes = 5, sub = rich ? [0, 0.14, 0.5, 0.86] : [0, 0.5], us = full ? [0, 0.012, 0.045, ...Array.from({ length: stripes }, (_, i) => sub.map((s) => (i + s) / stripes)).flat().filter((u) => u > 0.05 && u < 0.95), 0.955, 0.988, 1] : rich ? [0, 0.012, 0.045, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 0.955, 0.988, 1] : [0, 0.02, 0.07, 0.3, 0.5, 0.7, 0.93, 0.98, 1]
  const vs = rich ? [0, 0.012, 0.04, 0.16, 0.3, 0.42, 0.54, 0.68, 0.84, 0.925, 0.97, 0.99, 1] : [0, 0.02, 0.07, 0.3, 0.54, 0.8, 0.925, 0.98, 1]
  const paint = (u: number, v: number): V3 => {
    if (!full) return k.a
    const i = Math.min(Math.floor(u * stripes), stripes - 1)
    return striped ? (i % 2 ? b : k.a) : k.pattern === 'halves' ? (u < 0.5 ? k.a : b) : k.pattern === 'hoop' ? (v > 0.42 && v < 0.68 ? b : k.a) : k.a
  }
  slab(m, body, us, vs, [W * 2, 0.82], paint, (u) => { if (!striped) return 0; const s = Math.abs(((u * stripes + 0.5) % 1) - 0.5); return u > 0.06 && u < 0.94 ? 0.02 * Math.exp(-((s / 0.1) ** 2)) : 0 })
  lining(m, body, rich ? [8, 6] : [5, 4], low, other.a)
  for (const s of [-1, 1]) {
    // From the shoulder outwards. The sleeve of seat 1 is longer and straight.
    const arm: Flat = (u, v) => { const a: [number, number] = [0.22, -0.36], c: [number, number] = [W - 0.03, -0.06], d: [number, number] = round ? [0.455, -0.215] : [0.485, -0.285], e: [number, number] = round ? [0.415, 0.01] : [0.47, -0.02], U = s > 0 ? u : 1 - u, p = (i: 0 | 1) => (a[i] + (c[i] - a[i]) * v) * (1 - U) + (d[i] + (e[i] - d[i]) * v) * U; return [s * (p(0) + (round ? 0.02 * Math.sin(Math.PI * v) * U : 0)), p(1)] }
    const out = (u: number) => (s > 0 ? u : 1 - u), line = rich ? [0, 0.3, 0.6, 0.82, 0.92, 0.97, 1] : [0, 0.45, 0.82, 0.93, 1], cross = rich ? [0, 0.05, 0.18, 0.5, 0.82, 0.95, 1] : [0, 0.08, 0.5, 0.92, 1]
    slab(m, arm, s > 0 ? line : line.map((u) => 1 - u).reverse(), cross, [0.26, 0.26], (u) => (out(u) > 0.82 ? k.mark : k.a), () => 0, TOP - 0.014)
    lining(m, arm, [2, 2], low, other.a)
  }
  // The neck: a dark hole with a rolled collar.
  const neck = (a: number, r: number): V3 => { const c = Math.cos(a), d = Math.sin(a); return [c * r, 0, -0.335 + (d > 0 ? d * r * (round ? 0.85 : 1.35 * (1 - 0.3 * Math.abs(c))) : d * r * 0.42)] }, n = rich ? 16 : 10
  const hole = Array.from({ length: n }, (_, i) => { const p = neck((i / n) * TAU, 0.088); return m.point([p[0], TOP + 0.002, p[2]], [0, 1, 0], { c: dim(k.a, 0.4), gloss: 0.2, sky: 0.5 }) }); for (let i = 1; i + 1 < n; i++) m.idx.push(hole[0], hole[i + 1], hole[i])
  m.add(tube(Array.from({ length: n + 1 }, (_, i) => add(neck((i / n) * TAU, 0.1), [0, TOP + 0.008, 0])), 0.021, rich ? 6 : 4, { c: k.mark, gloss: 0.3 }, false))
  if (full) badge(m, seat, k, rich)
  return m
}
/** The badge on the chest: a dish with the emblem and a rolled ring. */
function badge(m: Mesh, seat: Seat, k: Colors, rich: boolean) {
  const R = 0.212, nu = seat === 0 ? (rich ? 30 : 18) : rich ? 32 : 16, z0 = 0.07, line: [number, number][] = [[1.02, TOP - 0.02], [1.0, TOP + 0.022], [0.93, TOP + 0.034], [0.86, TOP + 0.02], [0.84, TOP + 0.014], [0, TOP + 0.02]], n = line.length - 1
  const side = (a: number) => { if (seat === 0) return 1; const step = TAU / 8, t = ((a % step) + step) % step - step / 2; return (Math.cos(step / 2) / Math.cos(t)) * 1.05 }
    m.skin(nu, n, (u, v) => { const t = Math.min(Math.max(v, 0), 1) * n, i = Math.min(Math.floor(t), n - 1), f = t - i, a = u * TAU, r = (line[i][0] + (line[i + 1][0] - line[i][0]) * f) * R * side(a); return [Math.cos(a) * r, line[i][1] + (line[i + 1][1] - line[i][1]) * f, z0 + Math.sin(a) * r] },
    { seams: true, look: (_u, v) => ({ c: v * n < 3 ? k.mark : k.a, gloss: 0.45 }), part: (_u, v) => (v * n > 4 ? 1 : 0), em: (_u, _v, p, part) => (part ? emblemAt(k.emblem, 0.5 + p[0] / (R * 1.76), 0.5 + (p[2] - z0) / (R * 1.76)) : [0, 0]) })
}
