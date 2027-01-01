/**
 * From soft forms to light models: each part of a figure is one lump of clay with one zone (what it is, see zones.ts).
 * A part is sculpted as a distance in space, hidden clay is taken away, and the rest is thinned out to two levels.
 */
import { MeshoptSimplifier } from 'meshoptimizer/simplifier'
import { Mesh, tube, unit } from '../../src/scene/mesh.ts'
import { FOOT, ZONE } from '../../src/scene/grounds/chess/zones.ts'
import { bake } from '../lib/bake.mjs'
import { skin } from '../lib/sculpt.mjs'
import { smooth } from '../lib/noise.mjs'

await MeshoptSimplifier.ready

/** An upright body through rings [height, half width, half depth, z, x]. Rings are joined by a soft curve. */
export function loft(keys, round = .02) {
  const n = keys.length, lerp = (y, k) => {
    let i = 0; while (i < n - 2 && y > keys[i + 1][0]) i++
    const g = (j) => keys[Math.min(Math.max(j, 0), n - 1)], a = g(i), b = g(i + 1), h = b[0] - a[0] || 1, t = Math.min(Math.max((y - a[0]) / h, 0), 1), v = (p) => p[k] ?? 0
    const slope = (p, q, r) => { const l = (v(q) - v(p)) / (q[0] - p[0] || 1), m = (v(r) - v(q)) / (r[0] - q[0] || 1); return l * m <= 0 ? 0 : 2 * l * m / (l + m) }
    const s0 = i === 0 ? (v(b) - v(a)) / h : slope(g(i - 1), a, b), s1 = i === n - 2 ? (v(b) - v(a)) / h : slope(a, b, g(i + 2)), t2 = t * t, t3 = t2 * t
    return v(a) * (2 * t3 - 3 * t2 + 1) + s0 * h * (t3 - 2 * t2 + t) + v(b) * (3 * t2 - 2 * t3) + s1 * h * (t3 - t2)
  }
  return (p) => {
    const w = lerp(p[1], 1), d = lerp(p[1], 2), x = p[0] - lerp(p[1], 4), z = p[2] - lerp(p[1], 3), k = Math.hypot(x / w, z / d), g = Math.hypot(x / (w * w), z / (d * d)), side = g < 1e-6 ? -Math.min(w, d) : k * (k - 1) / g
    const end = Math.max(keys[0][0] - p[1], p[1] - keys[n - 1][0]), h = Math.max(round - Math.abs(side - end), 0)
    return Math.max(side, end) + h * h / (4 * round)
  }
}
/** Turns a form around a point. Angles in radians around x, y and z. */
export function turn(f, c, [ax = 0, ay = 0, az = 0]) {
  const X = [Math.cos(ax), Math.sin(ax)], Y = [Math.cos(ay), Math.sin(ay)], Z = [Math.cos(az), Math.sin(az)]
  return (p) => { let x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2]; [x, z] = [x * Y[0] - z * Y[1], x * Y[1] + z * Y[0]]; [y, z] = [y * X[0] + z * X[1], -y * X[1] + z * X[0]]; [x, y] = [x * Z[0] + y * Z[1], -x * Z[1] + y * Z[0]]; return f([x + c[0], y + c[1], z + c[2]]) }
}
/** Makes a form bigger around a point. */
export const zoom = (f, c, k) => (p) => f([0, 1, 2].map((i) => (p[i] - c[i]) / k + c[i])) * k
export const shift = (f, d) => (p) => f([p[0] - d[0], p[1] - d[1], p[2] - d[2]])
export const mirror = (f) => (p) => f([-p[0], p[1], p[2]])
export const box = (c, h, r) => (p) => { const q = [0, 1, 2].map((k) => Math.abs(p[k] - c[k]) - h[k] + r); return Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - r }
export const both = (a, b) => (p) => Math.max(a(p), b(p))
export const grow = (f, r) => (p) => f(p) - r
/** Walks from outside along `dir` until it meets the clay. */
export function meet(f, from, dir, far = 1.5) { let t = 0; for (let i = 0; i < 300 && t < far; i++) { const d = f([from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t]); if (d < 4e-4) break; t += Math.max(d * .6, 4e-4) } return [0, 1, 2].map((k) => from[k] + dir[k] * t) }

const DIGIT = {
  0: [Array.from({ length: 15 }, (_, i) => [Math.cos(i / 14 * 6.2832 + .8) * .27, .5 + Math.sin(i / 14 * 6.2832 + .8) * .5])],
  1: [[[-.2, .74], [.02, 1], [.02, .5], [.02, 0]]], 4: [[[.14, 0], [.14, .5], [.14, 1], [-.1, .66], [-.3, .3], [.02, .3], [.34, .3]]], 7: [[[-.28, 1], [0, 1], [.28, 1], [.1, .55], [-.06, 0]]],
  9: [[[.26, .68], [.14, .94], [-.1, .98], [-.27, .74], [-.14, .48], [.1, .48], [.26, .7], [.24, .35], [.06, 0]]],
}
/** A number of thin clay rolls, pressed on the back. `f` is the clothing, `at` the middle, `tall` the height. */
export function number(text, f, at, tall, r, sides) {
  const m = new Mesh(), step = tall * .8, n = text.length
  ;[...text].forEach((c, i) => { const cx = at[0] + (i - (n - 1) / 2) * step * (text === '11' ? .7 : text === '10' ? .82 : 1); for (const line of DIGIT[c]) m.add(tube(line.map(([x, y]) => { const q = [cx + x * tall * .95, at[1] + (y - .5) * tall, .6], p = meet(f, q, [0, 0, -1], .7); return p[2] < -.05 ? [q[0] * .85, q[1], 0] : p }), r, sides, { c: [0, 0, 0] })) })
  return m
}

/** What a lump looks like to the simplifier and back. */
function thin(m, error) {
  const pos = Float32Array.from(m.pos), nor = Float32Array.from(m.nor)
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(m.idx), pos, 3, nor, 3, [.5 * error * 4, .5 * error * 4, .5 * error * 4], null, 0, error, ['ErrorAbsolute', 'Prune'])
  return { pos: m.pos, nor: m.nor, idx: [...idx] }
}
/** Takes away what lies inside other lumps. */
function bare(m, others) {
  const inside = new Uint8Array(m.pos.length / 3); for (let i = 0; i < inside.length; i++) { const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]; inside[i] = others.some((f) => f(p) < -.011) ? 1 : 0 }
  const idx = []; for (let i = 0; i < m.idx.length; i += 3) if (!(inside[m.idx[i]] && inside[m.idx[i + 1]] && inside[m.idx[i + 2]])) idx.push(m.idx[i], m.idx[i + 1], m.idx[i + 2])
  m.idx = idx; return m
}
/** Writes a lump into the figure. The places in the relief are made when the kit is painted. */
function lay(out, m, zone, kit) {
  const seen = new Map()
  for (const i of m.idx) {
    let id = seen.get(i)
    if (id === undefined) { const p = m.pos.slice(i * 3, i * 3 + 3), u = kit ? kit(p) : [0, 0]; id = out.point(p, m.nor.slice(i * 3, i * 3 + 3), { c: [(zone / 255) ** 2, Math.min(Math.max(u[0], 0), 1) ** 2, Math.min(Math.max(u[1], 0), 1) ** 2], sky: 1, sun: 1, gloss: 1, metal: 0 }); seen.set(i, id) }
    out.idx.push(id)
  }
}
/**
 * parts: { zone, f, box, size?, kit?, soft? } for sculpted lumps, { zone, make(fine) } for small built ones.
 * level 0 is for high quality, 1 for low. Returns one mesh per level: red is the zone, green and blue the place in the kit,
 * surface: sky, sun for seat 0, sun for seat 1.
 */
export async function figure(name, parts, key, scale = 1) {
  const solid = parts.filter((p) => p.f), raw = solid.map((p) => { const m = skin(p.f, p.box, p.size ?? .013, () => ({ c: [0, 0, 0] })); return bare(m, solid.filter((q) => q !== p && !q.loose).map((q) => q.f)) }), out = []
  for (const level of [0, 1]) {
    const m = new Mesh()
    solid.forEach((p, i) => lay(m, thin(raw[i], (level ? .0095 : .0021) * (p.soft ?? 1)), ZONE[p.zone], p.kit))
    for (const p of parts) if (p.make) { const q = p.make(!level); if (q) lay(m, q, ZONE[p.zone], p.kit) }
    for (let i = 0; i < m.pos.length; i++) m.pos[i] = i % 3 === 1 ? FOOT + (m.pos[i] - FOOT) * scale : m.pos[i] * scale
    const all = new Mesh().add(m), disc = [[-.34, 0, -.34], [.34, 0, -.34], [.34, 0, .34], [-.34, 0, .34]].map((p) => all.point([p[0], .125, p[2]], [0, 1, 0], { c: [0, 0, 0] })); all.idx.push(disc[0], disc[2], disc[1], disc[0], disc[3], disc[2])
    // The side away from the sun counts as open: the light there is zero anyway, and the board can be turned.
    const long = Math.hypot(...key), sunny = (v, m, i, s) => { const d = (m.nor[i * 3] * key[0] * s + m.nor[i * 3 + 1] * key[1] + m.nor[i * 3 + 2] * key[2] * s) / long; return v + (1 - v) * smooth(.1, -.1, d) }
    const o = { key, wide: .09, suns: 20, skies: 72, far: .55, lift: .006 }, a = await bake(all, m.pos, m.nor, o), b = await bake(all, m.pos, m.nor, { ...o, key: [-key[0], key[1], -key[2]], skies: 1 })
    for (let i = 0; i < m.points; i++) { m.surf[i * 4] = .25 + .75 * smooth(0, .95, a.sky[i]); m.surf[i * 4 + 1] = sunny(a.sun[i], m, i, 1); m.surf[i * 4 + 2] = sunny(b.sun[i], m, i, -1); m.surf[i * 4 + 3] = 0 }
    out.push(m)
  }
  const box = [1, 0, 2].map((k) => { let a = 9, b = -9; for (let i = k; i < out[0].pos.length; i += 3) { a = Math.min(a, out[0].pos[i]); b = Math.max(b, out[0].pos[i]) } return `${a.toFixed(2)}..${b.toFixed(2)}` })
  console.log(' ', name.padEnd(8), 'triangles', out.map((m) => m.triangles).join(' / '), ' y', box[0], ' x', box[1], ' z', box[2])
  return out
}
export { unit }
