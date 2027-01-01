/** The tiles of dominoes: cream clay with half-sunk footballs as dots, a brass pin in the middle, and kit and emblem on the backs. */
import type { BufferGeometry } from 'three'
import type { Seat } from '../../../contract.ts'
import { emblemAt } from '../../emblems.ts'
import { geometry } from '../../geometry.ts'
import type { Body, Pieces } from '../../ground.ts'
import type { Colors } from '../../kit.ts'
import { block, dim, linear, Mesh, mixed, type V3 } from '../../mesh.ts'
import { BUS, TALL } from './layout.ts'

const TAU = Math.PI * 2, W = 0.95, D = 1.95, CREAM = linear('#eadfc4'), SEAM = linear('#6d5b47'), PIT = linear('#a8977a'), BRASS = linear('#dca23a'), GOLD = linear('#ffc21f'), EMPTY = emblemAt('lizard', 0.03, 0.03)
/** Each number has its own colour, from light to dark as far apart as dark dots on cream allow. The count is what matters. */
const TINT = ['#000000', '#2372c4', '#cf3f26', '#2b8445', '#7d3c9c', '#c46a10', '#2a3344'].map(linear)
/** Dots of a half, in steps from its middle. Six lies in two rows along the tile. */
const SPOTS: [number, number][][] = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]]

/** The upper part of a football, as one sees it from above: a dark patch on top and five around it. */
function dot(tint: V3, r: number, fine: boolean): Mesh {
  const rows = fine ? [0, 0.2, 0.36, 0.62, 0.8, 1] : [0, 0.34, 0.7, 1], nv = rows.length - 1, n = fine ? 20 : 10, dark = dim(tint, 0.3), pale = mixed(tint, [0.9, 0.85, 0.75], 0.1)
  return new Mesh().skin(n, nv, (u, v) => { const a = u * TAU, b = v * TAU * 0.235; return [Math.cos(a) * Math.sin(b) * r, Math.cos(b) * r, Math.sin(a) * Math.sin(b) * r] }, {
    vs: rows, flip: true, seams: true, look: (u, v) => { const five = Math.abs((((u * 5) % 1) + 1) % 1 - 0.5); return { c: v < 0.35 || (v > 0.68 && five < 0.26) ? dark : pale, gloss: 0.85, sky: v > 0.8 ? 0.6 : 1 } }, uv: (u, v) => [u * 2, v],
  })
}
function disc(x: number, y: number, z: number, r: number, n: number, c: V3, sky = 1, inner?: V3): Mesh {
  return new Mesh().skin(n, 1, (u, v) => [x + Math.cos(u * TAU) * r * v, y, z + Math.sin(u * TAU) * r * v], { flip: true, look: (_u, v) => ({ c: inner && v < 0.5 ? inner : c, gloss: 0.3, sky }) })
}
/** The body: soft edges, and no side quite straight, as if pressed by hand. */
function body(c: V3, fine: boolean): Mesh {
  const m = block(W, TALL, D, 0.085, (_p, n) => ({ c: dim(c, 0.9 + 0.1 * Math.max(...n.map(Math.abs))), gloss: 0.62 }), fine ? [4, 1, 8] : [2, 1, 4], false, { light: !fine, skip: ['-y'] })
  for (let i = 0; i < m.pos.length; i += 3) { const [x, y, z] = [m.pos[i], m.pos[i + 1], m.pos[i + 2]]; m.pos[i] = x * (1 + 0.012 * Math.sin(z * 4 + 1)); m.pos[i + 1] = y + TALL / 2; m.pos[i + 2] = z * (1 + 0.006 * Math.sin(x * 7)) }
  // Wide, calm fingerprints: the dots must stay the loudest. A place in the picture of the emblems makes the relief weaker, and this one is empty.
  for (let i = 0; i < m.uv.length; i++) m.uv[i] *= 0.45
  for (let i = 0; i < m.em.length; i += 2) [m.em[i], m.em[i + 1]] = EMPTY
  return m
}
/**
 * A bright golden plate below the tile. It lies hidden in the ground. When the stage lifts a tile that may be played, the plate comes out
 * and frames the tile. Its normals look toward the sun, so that it shines in every light.
 */
function halo(side: number, front: number, deep: number): Mesh {
  const m = new Mesh(), l = Math.hypot(...BUS.key), n = BUS.key.map((v) => v / l) as V3, w = W / 2 + side, d = D / 2 + front, look = { c: GOLD, gloss: 0.2 }
  const p = [-deep, -0.016].flatMap((y) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => m.point([x, y, z], n, look, [0, 0], EMPTY)))
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.idx.push(p[i], p[4 + i], p[4 + j], p[i], p[4 + j], p[j]) }
  m.idx.push(p[4], p[6], p[5], p[4], p[7], p[6], p[0], p[1], p[2], p[0], p[2], p[3])
  return m
}
function face(a: number, b: number, fine: boolean): Mesh {
  const m = body(CREAM, fine).add(halo(0.1, 0.13, 0.08))
  // The groove between the halves, and a brass pin as on old sets.
  m.place(block(W * 0.84, 0.02, 0.04, 0.01, { c: SEAM, gloss: 0.2, sky: 0.6 }, [1, 1, 1], false, { light: true, skip: ['-y'] }), [0, TALL - 0.005, 0])
  m.place(dot(BRASS, 0.075, false), [0, TALL - 0.03, 0]); for (let i = m.points - 1, left = 44; left > 0 && i >= 0; i--, left--) { /* Brass shines and has no patches. */ m.surf[i * 4 + 3] = 1; m.col.splice(i * 3, 3, ...BRASS) }
  for (const [n, z] of [[a, -0.485], [b, 0.485]]) for (const [x, y] of SPOTS[n]) {
    // Six stand in two rows of three, so they are a little closer.
    const r = n === 1 ? 0.155 : n === 6 ? 0.122 : 0.13, px = x * 0.245, pz = z + y * (n === 6 ? 0.285 : 0.245)
    m.add(disc(px, TALL + 0.004, pz, r * 1.22, fine ? 16 : 8, CREAM, 0.95, dim(PIT, 0.5))); m.place(dot(TINT[n], r, fine), [px, TALL - r * 0.2, pz], x + y * 2 + z)
  }
  return m
}
const same = (k: Colors) => k.a.every((x, i) => Math.abs(x - k.b[i]) < 0.02)
/** Kit, frame and emblem. */
function back(kit: Colors, fine: boolean): Mesh {
  const m = body(CREAM, fine), w = W * 0.84, d = D * 0.915, n = 5, per = fine ? 3 : 1, rows = fine ? 20 : 10
  const color = (u: number, v: number): V3 => {
    const e = Math.min(u * w, (1 - u) * w, v * d, (1 - v) * d); if (e < 0.05) return kit.pattern === 'plain' ? kit.mark : kit.trim
    if (kit.pattern === 'stripes') { const i = Math.floor(u * n); return same(kit) ? (i === 2 ? kit.trim : kit.a) : i % 2 ? kit.b : kit.a }
    if (kit.pattern === 'halves') return v < 0.5 ? kit.a : kit.b
    if (kit.pattern === 'hoop') return Math.abs(v - 0.5) < 0.19 ? kit.b : kit.a
    if (kit.pattern === 'sash') return Math.abs(v - 0.5 - (u - 0.5) * 0.5) < 0.14 ? kit.b : kit.a
    return kit.a
  }
  const us = [0, 0.06, ...Array.from({ length: n * per + 1 }, (_, i) => i / n / per).filter((u) => u > 0.07 && u < 0.93), 0.94, 1], vs = [0, 0.028, ...Array.from({ length: rows + 1 }, (_, i) => i / rows).filter((v) => v > 0.04 && v < 0.96), 0.972, 1]
  m.skin(0, 0, (u, v) => { const a = Math.min(Math.max(u, 0), 1), b = Math.min(Math.max(v, 0), 1), e = Math.min(a, 1 - a, (b * d) / w, ((1 - b) * d) / w); return [(u - 0.5) * w, TALL + 0.022 * Math.min(1, e / 0.03), (v - 0.5) * d] }, { us, vs, seams: true, look: (u, v) => ({ c: color(u, v), gloss: 0.5 }) })
  // A round badge with the emblem.
  const R = 0.4, line: [number, number][] = [[1.1, 0.012], [1.06, 0.045], [0.98, 0.05], [0.94, 0.036], [0, 0.038]], nv = line.length - 1
  m.skin(fine ? 32 : 16, nv, (u, v) => { const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, q = (line[i][0] + (line[i + 1][0] - line[i][0]) * f) * R; return [Math.cos(u * TAU) * q, TALL + line[i][1] + (line[i + 1][1] - line[i][1]) * f, Math.sin(u * TAU) * q] }, {
    seams: true, part: (_u, v) => (v * nv > nv - 1 ? 1 : 0), look: (_u, v) => ({ c: v * nv > nv - 1 ? kit.a : kit.mark, gloss: 0.5 }), em: (_u, _v, p, part) => (part ? emblemAt(kit.emblem, 0.5 + p[0] / (R * 1.84), 0.5 + p[2] / (R * 1.84)) : [0, 0]),
  })
  return m
}
/** A speck for seats whose colours a face never wears: faces belong to nobody and are drawn with seat 0. */
const none = () => { const m = new Mesh(), a = m.point([0, 0, 0], [0, 1, 0], { c: CREAM }); m.idx.push(a, a, a); return m }

const KINDS = Array.from({ length: 49 }, (_, i) => `d${Math.floor(i / 7)}${i % 7}`)
export const pieces: Pieces = {
  kinds: [...KINDS, 'back'], careless: 0,
  body: (): Body => ({ radius: 1, height: TALL, box: [W / 2, D / 2], weight: 0.6 }),
  model: (kind, seat: Seat, kit: Colors, fine: number): BufferGeometry => geometry(kind === 'back' ? back(kit, fine > 0.7) : seat ? none() : face(Number(kind[1]), Number(kind[2]), fine > 0.7), true),
}
