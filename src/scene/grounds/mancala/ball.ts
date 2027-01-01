/** A small clay ball for the hollows: cream, with twelve pressed patches, six in the strongest colour of each club. */
import type { Colors } from '../../kit.ts'
import { add, cross, linear, Mesh, mixed, RELIEF, unit, type V3 } from '../../mesh.ts'

export const RADIUS = 0.182
const CREAM = linear('#f6ecd6')
/** The colour of a club that stands out most on cream. */
export function strongest(k: Colors): V3 {
  const far = (c: V3) => c.reduce((s, v, i) => s + Math.abs(Math.cbrt(v) - Math.cbrt(CREAM[i])) * (1 + Math.max(...c) - Math.min(...c)), 0)
  return [k.a, k.b, k.trim].reduce((best, c) => (far(c) > far(best) ? c : best))
}
const F = (1 + Math.sqrt(5)) / 2, V: V3[] = []
for (const a of [-1, 1]) for (const b of [-F, F]) V.push([0, a, b], [a, b, 0], [b, 0, a])
const near = (i: number, j: number) => i !== j && Math.hypot(...V[i].map((x, k) => x - V[j][k])) < 2.01
const cut = (i: number, j: number) => V[i].map((x, k) => x * 0.64 + V[j][k] * 0.36) as V3

export function ball(kits: Colors[], n: number): Mesh {
  const tints = (kits.length > 1 ? kits : [kits[0], kits[0]]).map(strongest)
  return skinned((five, near) => (five ? { c: tints[near ? 0 : 1], gloss: 0.6 } : { c: CREAM, gloss: 0.5 }), n)
}
/** Twelve patches with five sides and twenty with six. `look` gets whether it is one with five, and on which half. */
export function skinned(look: (five: boolean, near: boolean) => { c: V3; gloss: number; metal?: number }, n: number): Mesh {
  const m = new Mesh(), r = RADIUS
  const face = (points: V3[], { c, gloss, metal = 0 }: ReturnType<typeof look>) => {
    const mid = points.reduce<V3>((s, p) => add(s, p, 1 / points.length), [0, 0, 0]), axis = unit(mid), x = unit(add(points[0], mid, -1)), y = cross(axis, x)
    const angle = (p: V3) => Math.atan2(p.reduce((s, v, k) => s + (v - mid[k]) * y[k], 0), p.reduce((s, v, k) => s + (v - mid[k]) * x[k], 0)), ring = [...points].sort((p, q) => angle(p) - angle(q))
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length], ids: number[][] = []
      for (let s = 0; s <= n; s++) {
        const row: number[] = []
        for (let t = 0; t <= s; t++) {
          const k = s / n, w = s ? t / s : 0, at = unit(mid.map((v, a) => v + (p[a] + (q[a] - p[a]) * w - v) * k) as V3), edge = Math.max(k - 0.7, 0) / 0.3, out = unit(mid.map((v, a) => p[a] + (q[a] - p[a]) * w - v) as V3)
          const P = at.map((v) => v * r * (1 - 0.045 * edge * edge)) as V3, low = Math.min(Math.max(-at[1], 0), 1)
          row.push(m.point([P[0], P[1] + r, P[2]], unit(add(at, out, edge * 0.8)), { c: mixed(c, [c[0] * 0.6, c[1] * 0.5, c[2] * 0.45], edge * 0.5), gloss, metal, sky: (1 - 0.3 * edge) * (1 - 0.55 * low) }, [(at[0] + at[1] * 0.4) * r * RELIEF, (at[2] + at[1] * 0.6) * r * RELIEF]))
        }
        ids.push(row)
      }
      for (let s = 0; s < n; s++) for (let t = 0; t <= s; t++) { m.idx.push(ids[s][t], ids[s + 1][t], ids[s + 1][t + 1]); if (t < s) m.idx.push(ids[s][t], ids[s + 1][t + 1], ids[s][t + 1]) }
    })
  }
  for (let i = 0; i < 12; i++) { const other = V.findIndex((v) => v.every((x, k) => Math.abs(x + V[i][k]) < 1e-6)); face(V.flatMap((_, j) => (near(i, j) ? [cut(i, j)] : [])), look(true, i < other)) }
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (near(i, j) && near(j, k) && near(i, k)) face([cut(i, j), cut(j, i), cut(j, k), cut(k, j), cut(k, i), cut(i, k)], look(false, false))
  return m
}
