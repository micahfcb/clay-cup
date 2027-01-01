/**
 * A football in one colour, the main one of its side: 12 and 20 puffed patches with grooves, and a small badge that looks at
 * the camera. The second colour of the kit is a thin ring only, so that a glance tells whose ball it is.
 * Seat 0 is round with a round badge. Seat 1 has eight flat sides and an eight-sided badge. The base lies at y 0.
 */
import type { Seat } from '../../../contract.ts'
import { emblemAt } from '../../emblems.ts'
import { bright, type Colors } from '../../kit.ts'
import { add, cross, dim, Mesh, mixed, rotation, unit, type V3 } from '../../mesh.ts'

const TAU = Math.PI * 2
/** The main colour once more, a little deeper, or lighter if it is nearly black: for patches, soles and pleats. */
export const deeper = (c: V3): V3 => (bright(c) > 0.03 ? dim(c, 0.78) : mixed(c, [1, 1, 1], 0.05))
/** Radius of the outline at an angle, 1 at the widest place. */
const outline = (seat: Seat, a: number, k = 1): number => { if (!seat) return 1; const step = TAU / 8, t = (((a % step) + step) % step) - step / 2; return 1 + (Math.min(Math.cos(step / 2) / Math.cos(t) * 1.045, 1.03) - 1) * k }

/** Twelve corners, the first one toward positive z. */
const CORNERS: V3[] = [[0, 0, 1], ...[0, 1].flatMap((s) => Array.from({ length: 5 }, (_, i): V3 => { const a = (i + s / 2) / 5 * TAU + Math.PI / 2, h = s ? -1 : 1; return [Math.cos(a) * 0.8944, Math.sin(a) * 0.8944, h * 0.4472] })), [0, 0, -1]]
const near = (i: number, j: number) => i !== j && CORNERS[i][0] * CORNERS[j][0] + CORNERS[i][1] * CORNERS[j][1] + CORNERS[i][2] * CORNERS[j][2] > 0.4

/** `tilt`: how far the badge looks up, in radians. `nest`: the rim is darker, because the ball stands in a hole. */
export function football(R: number, seat: Seat, kit: Colors, fine: number, o: { tilt: number; nest?: boolean }): Mesh {
  const one = new Mesh(), n = fine > 0.9 ? 4 : fine > 0.7 ? 3 : 2, dark = deeper(kit.a)
  const shape = (p: V3): V3 => { const q = Math.hypot(p[0], p[1]), k = outline(seat, Math.atan2(p[1], p[0]), q * q); return [p[0] * k, p[1] * k, p[2]] }
  const shade = (p: V3, edge: number) => (1 - 0.45 * edge) * (o.nest ? 1 - 0.3 * Math.min(Math.max((Math.hypot(p[0], p[1]) - 0.74) / 0.24, 0), 1) : 1)
  const face = (points: V3[], c0: V3) => {
    const c = points.reduce<V3>((s, p) => add(s, p, 1 / points.length), [0, 0, 0]), axis = unit(c), x = unit(add(points[0], c, -1)), y = cross(axis, x), angle = (p: V3) => { const d = add(p, c, -1); return Math.atan2(d[0] * y[0] + d[1] * y[1] + d[2] * y[2], d[0] * x[0] + d[1] * x[1] + d[2] * x[2]) }
    const ring = [...points].sort((p, q) => angle(p) - angle(q))
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length], ids: number[][] = []
      for (let s = 0; s <= n; s++) {
        const row: number[] = []
        for (let t = 0; t <= s; t++) {
          // The last step is short: a puffed edge needs its points close to the groove.
          const k = s === n ? 1 : n === 4 ? [0, 0.45, 0.78, 0.92][s] : n === 3 ? [0, 0.5, 0.86][s] : [0, 0.84][s], w = s ? t / s : 0, out = add(add([0, 0, 0], p), add(q, p, -1), w), at = unit(add(c, add(out, c, -1), k)), edge = Math.max(k - 0.8, 0) / 0.2
          const nor = unit(add(at, unit(add(out, c, -1)), edge * 0.85)), v = shape(at)
          row.push(one.point([v[0] * R * (1 - 0.045 * edge), v[1] * R * (1 - 0.045 * edge), v[2] * R * (1 - 0.045 * edge)], nor, { c: c0, gloss: 0.5, sky: shade(at, edge) }, [(at[0] + 3) * R * 0.46, (at[1] + at[2] * 0.7) * R * 0.46]))
        }
        ids.push(row)
      }
      for (let s = 0; s < n; s++) for (let t = 0; t <= s; t++) { one.idx.push(ids[s][t], ids[s + 1][t], ids[s + 1][t + 1]); if (t < s) one.idx.push(ids[s][t], ids[s + 1][t + 1], ids[s][t + 1]) }
    })
  }
  // Nobody sees the back during play. Menu pictures have all of it.
  const last = fine > 0.9 ? 12 : 11, behind = (...k: number[]) => fine <= 0.9 && k.reduce((z, i) => z + CORNERS[i][2], 0) < -1.6
  const cut = (i: number, j: number): V3 => add(add([0, 0, 0], CORNERS[i], 2 / 3), CORNERS[j], 1 / 3)
  // The badge covers the patch in front.
  for (let i = 1; i < last; i++) face(CORNERS.flatMap((_, j) => (near(i, j) ? [cut(i, j)] : [])), dark)
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (near(i, j) && near(j, k) && near(i, k) && !behind(i, j, k)) {
    face([cut(i, j), cut(j, i), cut(j, k), cut(k, j), cut(k, i), cut(i, k)], kit.a)
  }
  // [radius, height above the ball, zone]: 1 rolled ring, 2 field with the emblem.
  const line: [number, number, number][] = fine > 0.7 ? [[0.45, -0.03, 1], [0.446, 0.012, 1], [0.432, 0.032, 1], [0.408, 0.032, 1], [0.39, 0.014, 2], [0.35, 0.008, 2], [0.2, 0.012, 2], [0, 0.014, 2]] : [[0.45, -0.03, 1], [0.434, 0.032, 1], [0.406, 0.032, 1], [0.384, 0.01, 2], [0.26, 0.012, 2], [0, 0.014, 2]], nv = line.length - 1
  one.skin(fine > 0.9 ? 40 : fine > 0.7 ? 32 : 24, nv, (u, v) => {
    const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, a = u * TAU, s = (k: 0 | 1) => line[i][k] + (line[i + 1][k] - line[i][k]) * f, q = s(0) * outline(seat, a, seat ? 1.6 : 1)
    return [Math.cos(a) * q * R, Math.sin(a) * q * R, (Math.sqrt(Math.max(1 - q * q, 0)) + s(1)) * R]
  }, {
    seams: true, part: (_u, v) => (line[Math.min(Math.floor(v * nv), nv - 1)][2] === 2 ? 1 : 0), flip: true,
    look: (_u, v) => ({ c: line[Math.min(Math.floor(v * nv), nv - 1)][2] === 2 ? kit.a : kit.mark, gloss: 0.5 }),
    uv: (_u, _v, p) => [p[0] * 1.3 + 2, p[1] * 1.3], em: (_u, _v, p, part) => (part ? emblemAt(kit.emblem, 0.5 + p[0] / (R * 0.8), 0.5 - p[1] / (R * 0.8)) : [0, 0]),
  })
  const turn = rotation(0, -o.tilt), m = new Mesh()
  return m.add(one, (p) => { const q = turn(p); return [q[0], q[1] + R, q[2]] }, turn)
}
