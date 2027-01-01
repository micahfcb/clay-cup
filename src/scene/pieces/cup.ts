/**
 * The cup of Clay Cup, our own shape: a chubby bowl of clay lobes in the kit, a brass rim with eight waves, two ears of
 * rolled clay that curl like snails, a clay football that sits in the bowl, and brass whistles on the foot, one for each
 * level. The emblem is on both sides, so that the cup can turn. It stands on y 0 and is about 2.3 high.
 */
import type { Level, Seat } from '../../contract.ts'
import { emblemAt } from '../emblems.ts'
import { geometry } from '../geometry.ts'
import type { Pieces } from '../ground.ts'
import { ball as football, RADIUS } from '../grounds/mancala/ball.ts'
import type { Colors } from '../kit.ts'
import { ball, block, dim, linear, Mesh, mixed, tube, turned, type Look, type V3 } from '../mesh.ts'

const TAU = Math.PI * 2, BRASS: Look = { c: linear('#e0a038'), gloss: 0.9, metal: 1 }, DARK = linear('#35283a'), PIT = linear('#1e1722')
const same = (a: V3, b: V3) => a.every((x, i) => Math.abs(x - b[i]) < 0.03)
/** Radius and height along the bowl, from the stem to the rim. */
const BOWL: [number, number][] = [[0.2, 0.74], [0.43, 0.77], [0.62, 0.88], [0.73, 1.06], [0.765, 1.28], [0.735, 1.5], [0.69, 1.66], [0.7, 1.74]]
const along = (line: [number, number][], v: number): [number, number] => { const n = line.length - 1, t = Math.min(Math.max(v, 0), 1) * n, i = Math.min(Math.floor(t), n - 1), f = t - i, at = (k: number) => line[Math.min(Math.max(k, 0), n)], q = (k: 0 | 1) => { const [a, b, c, d] = [at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k]]; return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3) }; return [q(0), q(1)] }

function whistle(on: boolean): Mesh {
  const m = new Mesh(), look: Look = on ? BRASS : { c: PIT, gloss: 0.1, sky: 0.5 }, deep = on ? 0.07 : 0.006
  // Seen from its side: a round body, a mouthpiece, a slot and a ring.
  m.skin(14, 4, (u, v) => { const line = [[0.088, 0], [0.09, deep * 0.6], [0.074, deep], [0.04, deep * 1.08], [0, deep * 1.1]], t = Math.min(Math.max(v, 0), 1) * 4, i = Math.min(Math.floor(t), 3), f = t - i, a = u * TAU, r = line[i][0] + (line[i + 1][0] - line[i][0]) * f; return [Math.cos(a) * r, Math.sin(a) * r, line[i][1] + (line[i + 1][1] - line[i][1]) * f] }, { look: () => look, flip: true })
  m.place(block(0.13, 0.064, deep * 1.5, on ? 0.014 : 0.002, look, [1, 1, 1], false, { light: true, skip: ['-z'] }), [0.085, 0.054, deep * 0.3])
  if (on) { m.place(block(0.035, 0.03, 0.03, 0.005, { c: PIT, gloss: 0.2 }, [1, 1, 1], false, { light: true }), [0.045, 0.084, deep * 0.72]); m.add(tube(Array.from({ length: 9 }, (_, i): V3 => [-0.108 + Math.cos(i / 8 * TAU) * 0.03, 0.03 + Math.sin(i / 8 * TAU) * 0.03, 0.02]), 0.01, 5, look, false)) }
  return m
}
function medal(k: Colors, seat: Seat): Mesh {
  const R = 0.465, line: [number, number][] = [[1, -0.1], [1.03, 0], [1, 0.05], [0.93, 0.068], [0.86, 0.05], [0.83, 0.03], [0.5, 0.045], [0, 0.05]], n = line.length - 1, m = new Mesh()
  const side = (a: number) => { if (seat === 0) return 1; const s = TAU / 8, t = (((a % s) + s) % s) - s / 2; return Math.cos(s / 2) / Math.cos(t) * 1.04 }
  return m.skin(40, n, (u, v) => { const t = Math.min(Math.max(v, 0), 1) * n, i = Math.min(Math.floor(t), n - 1), f = t - i, a = u * TAU, q = (line[i][0] + (line[i + 1][0] - line[i][0]) * f) * R * side(a); return [Math.cos(a) * q, Math.sin(a) * q, line[i][1] + (line[i + 1][1] - line[i][1]) * f] },
    { flip: true, seams: true, look: (_u, v) => (v * n < 4.9 ? BRASS : { c: k.a, gloss: 0.55 }), part: (_u, v) => (v * n > 5 ? 1 : 0), uv: (_u, _v, p) => [p[0], p[1]], em: (_u, _v, p, part) => (part ? emblemAt(k.emblem, 0.5 + p[0] / (R * 1.72), 0.5 - p[1] / (R * 1.72)) : [0, 0]) })
}
/** An ear of rolled clay: out from the rim, down in a wide bow, and in to a curl. */
function ear(k: Colors, s: 1 | -1): Mesh {
  const m = new Mesh(), c = same(k.a, k.b) || k.pattern === 'plain' ? k.trim : k.b, n = 30, points: V3[] = []
  for (let i = 0; i <= n; i++) { const t = i / n, a = 2.75 - t * 8.6, q = 0.42 * (1 - t) ** 0.72 + 0.045; points.push([s * (0.99 + Math.cos(a) * q * 0.95), 1.32 + Math.sin(a) * q * 1.05, 0.03 * Math.sin(t * 5)]) }
  m.add(tube(points, (t) => 0.1 * (1 - 0.42 * t), 9, (t) => ({ c, gloss: 0.5, sky: 0.75 + 0.25 * (1 - t) }))); m.place(ball(0.082, 6, BRASS), points[n]); return m
}

export function cup(k: Colors, level: Level, seat: Seat = 0): Mesh {
  const m = new Mesh(), b = same(k.a, k.b) ? k.trim : k.b
  // Foot: a round block with the whistles, and a brass ring above and below.
  m.add(turned([[0.78, 0], [0.84, 0.02], [0.85, 0.06], [0.82, 0.085]], 40, BRASS)); m.add(turned([[0.79, 0.075], [0.795, 0.34], [0.78, 0.38], [0.73, 0.405], [0.3, 0.44]], 40, { c: DARK, gloss: 0.6 })); m.add(turned([[0.5, 0.41], [0.52, 0.45], [0.47, 0.485], [0.38, 0.49], [0, 0.5]], 32, BRASS))
  for (const back of [0, Math.PI]) for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.37 + back; m.place(whistle(i < level), [Math.sin(a) * 0.79, 0.215, Math.cos(a) * 0.79], a, 1.16) }
  // Stem: three pressed beads.
  for (const [r, y, c] of [[0.34, 0.54, k.a], [0.27, 0.65, b], [0.3, 0.75, k.a]] as [number, number, V3][]) m.place(ball(r, 9, { c, gloss: 0.5, sky: 0.8 }, 0.27), [0, y, 0])
  // Bowl: twelve lobes. Each kind of kit has its own way around it.
  const lobes = 12, sub = 6, twist = k.pattern === 'sash' ? 0.16 : 0, nv = 16
  m.skin(lobes * sub, nv, (u, v) => { const [q, y] = along(BOWL, v), a = (u + twist * v) * TAU, groove = Math.abs(Math.sin(u * lobes * Math.PI)) ** 0.7, r = q * (1 - 0.085 * (1 - groove) * Math.min(1, (1 - v) * 6) * Math.min(1, v * 5)); return [Math.sin(a) * r, y, Math.cos(a) * r] }, {
    flip: true, seams: true, uv: (u, v) => [u * 4, v * 1.3], look: (u, v) => {
      const i = Math.floor(u * lobes), odd = i % 2 === 1, c = k.pattern === 'stripes' && !same(k.a, k.b) ? (odd ? b : k.a) : k.pattern === 'hoop' ? (v > 0.3 && v < 0.72 ? k.a : b) : k.pattern === 'halves' ? (u < 0.5 ? b : k.a) : k.pattern === 'sash' ? (i % 3 ? k.a : b) : v < 0.26 ? b : k.a
      return { c, gloss: 0.5, sky: 0.55 + 0.45 * Math.min(1, v * 1.8) }
    },
  })
  // Rim: brass, in eight waves, open like a flower. Inside it is dark below.
  const waves = 8, lip: [number, number][] = [[0.67, 1.66], [0.75, 1.69], [0.78, 1.76], [0.83, 1.86], [0.84, 1.9], [0.8, 1.905], [0.75, 1.83], [0.69, 1.74], [0.55, 1.54], [0, 1.44]]
  m.skin(64, lip.length - 1, (u, v) => { const n = lip.length - 1, t = Math.min(Math.max(v, 0), 1) * n, i = Math.min(Math.floor(t), n - 1), f = t - i, a = u * TAU, r = lip[i][0] + (lip[i + 1][0] - lip[i][0]) * f, y = lip[i][1] + (lip[i + 1][1] - lip[i][1]) * f, h = Math.max(0, (y - 1.7) / 0.2), w = Math.cos(a * waves); return [Math.sin(a) * r * (1 + 0.03 * w * h), y + 0.055 * w * h, Math.cos(a) * r * (1 + 0.03 * w * h)] },
    { flip: true, look: (_u, v) => { const t = v * (lip.length - 1); return { ...BRASS, c: mixed(BRASS.c, dim(BRASS.c, 0.3), Math.min(Math.max((t - 5.5) / 1.5, 0), 1)), sky: 1 - 0.7 * Math.min(Math.max((t - 5.5) / 1.5, 0), 1) } } })
  m.add(ear(k, 1)).add(ear(k, -1)); for (const back of [0, Math.PI]) m.place(medal(k, seat), [0, 1.25, Math.cos(back) * 0.72], back, 1, -0.05)
  // The ball of the last match sits in the cup.
  m.place(football([k], 3), [0, 1.49, 0], 0.5, 0.52 / RADIUS, 0.35, 0.2)
  // Large calm prints of fingers, not many small ones.
  for (let i = 0; i < m.uv.length; i++) m.uv[i] *= 0.5
  return m
}
export const cupPieces = (level: Level): Pieces => ({ kinds: ['cup'], careless: 0, body: () => ({ radius: 0.77, height: 2.6, weight: 2 }), model: (_kind, seat, kit) => geometry(cup(kit, level, seat), true) })
