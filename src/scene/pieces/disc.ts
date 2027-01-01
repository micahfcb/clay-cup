/**
 * The checkers disc: a thick puck of clay with coils in kit colours around the rim, a rolled ring, and a dish with the
 * emblem. Seat 0 is round, seat 1 has eight flat sides. A king stands higher, wears the captain's band and a brass crown.
 * Height 0.33 of a square, width 0.78. The base lies at y 0.
 */
import type { Seat } from '../../contract.ts'
import { emblemAt } from '../emblems.ts'
import type { Colors } from '../kit.ts'
import { ball, dim, linear, Mesh, mixed, tube, type Look, type V3 } from '../mesh.ts'

const TAU = Math.PI * 2
export const DISC = { radius: 0.39, height: 0.33, king: 0.5 }

/** Radius of the outline at an angle, 1 at the widest place. */
function outline(seat: Seat, a: number): number {
  if (seat === 0) return 1 + 0.008 * Math.sin(a * 2 + 1) + 0.006 * Math.sin(a * 5)
  const sides = seat === 1 ? 8 : seat === 2 ? 4 : 3, step = TAU / sides, t = (((a + step / 2) % step) + step) % step - step / 2, flat = Math.cos(step / 2) / Math.cos(Math.abs(t) - step / 2 + 1e-9)
  // `t` is measured from a corner, so that the corners keep a small round edge.
  return Math.min(flat, 1 - 0.12 * Math.max(0, 0.12 - Math.abs(t)) * 2) * (seat === 1 ? 1.035 : 1.08)
}

export function disc(seat: Seat, kit: Colors, king: boolean, fine = 1): Mesh {
  const m = new Mesh(), R = DISC.radius, H = king ? DISC.king : DISC.height, lift = H - DISC.height
  const stripes = kit.pattern === 'stripes', same = kit.a.every((x, i) => Math.abs(x - kit.b[i]) < 0.02)
  const sectors = stripes ? 16 : kit.pattern === 'sash' ? 8 : 16, per = Math.max(2, Math.round((sectors === 8 ? 10 : 5) * fine)), nu = sectors * per
  // [radius, height, zone]: 0 rim, 1 lip, 2 rolled ring, 3 dish.
  const line: [number, number, number][] = [[0.9, 0, 0], [0.965, 0.022, 0], [0.995, 0.06, 0], [1, 0.115, 0], [1.004, 0.165, 0], [1, 0.215 + lift, 0], [0.985, 0.262 + lift, 0], [0.945, 0.3 + lift, 1], [0.9, 0.321 + lift, 1], [0.86, 0.322 + lift, 1], [0.825, 0.305 + lift, 1], [0.815, 0.312 + lift, 2], [0.788, 0.324 + lift, 2], [0.758, 0.312 + lift, 2], [0.742, 0.282 + lift, 2], [0.72, 0.277 + lift, 3], [0.52, 0.283 + lift, 3], [0.25, 0.285 + lift, 3], [0, 0.286 + lift, 3]]
  const nv = line.length - 1, along = line.map(() => 0); for (let i = 1; i < line.length; i++) along[i] = along[i - 1] + Math.hypot((line[i][0] - line[i - 1][0]) * R, line[i][1] - line[i - 1][1])
  const at = (u: number, v: number): V3 => {
    const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, a0 = u * TAU + 0.0001, zone = line[i][2], s = (k: number) => line[i][k] + (line[i + 1][k] - line[i][k]) * f
    const shape = zone >= 2 ? 1 + (outline(seat, a0) - 1) * 0.55 : outline(seat, a0)
    let r = s(0) * R * shape, y = s(1)
    // Each stripe is its own roll of clay: a low belly, with a groove where two of them meet.
    const cell = (((u * sectors) % 1) + 1) % 1, seam = Math.min(cell, 1 - cell), groove = Math.exp(-((seam / 0.085) ** 2)), side = Math.min(Math.max(t / 1.5, 0), 1) * Math.min(Math.max((10.4 - t) / 2, 0), 1)
    if (stripes || kit.pattern === 'sash') { r += R * side * (0.014 * Math.sin(Math.PI * cell) - 0.03 * groove); y -= 0.012 * groove * side * Math.min(Math.max(t - 6, 0), 1) }
    y += (0.006 * Math.sin(a0 * 3 + seat) + 0.004 * Math.sin(a0 * 7 + 2)) * Math.min(y * 5, 1) * (zone === 3 ? 0.3 : 1)
    r *= 1 + 0.006 * Math.sin(a0 * 4 + y * 9)
    const turn = kit.pattern === 'sash' && zone < 2 ? y * 1.1 : 0, a = a0 + turn
    return [Math.cos(a) * r, y, Math.sin(a) * r]
  }
  const paint = (u: number, v: number): V3 => {
    const t = v * nv, zone = line[Math.min(Math.floor(t), nv - 1)][2], sector = Math.floor(u * sectors + 1e-6)
    if (zone === 2) return kit.mark
    if (zone === 3) return kit.a
    if (stripes) return same ? (sector % 4 === 0 ? kit.trim : kit.a) : sector % 2 ? kit.b : kit.a
    if (kit.pattern === 'halves') return sector < 4 || sector >= 12 ? kit.b : kit.a
    if (kit.pattern === 'sash') return sector % 2 ? kit.b : kit.a
    if (kit.pattern === 'hoop') return t > 2 && t < 5 ? kit.b : kit.a
    return t > 3 && t < 5 ? kit.mark : kit.a
  }
  m.skin(nu, nv, at, {
    seams: true, look: (u, v) => ({ c: paint(u, v), gloss: 0.45, sky: v * nv > 14 && v * nv < 15.6 ? 0.72 : 1 }),
    part: (_u, v) => (v * nv < 7 ? 0 : v * nv < 15 ? 1 : 2),
    uv: (u, v, p, part) => (part ? [p[0], p[2]] : [u * TAU * R + 2, along[Math.round(v * nv)]]),
    em: (_u, _v, p, part) => (part === 2 ? emblemAt(kit.emblem, 0.5 + p[0] / (R * 1.46), 0.5 + p[2] / (R * 1.46)) : [0, 0]),
  })
  if (king) { m.add(band(seat, kit, lift, nu)); m.place(crown(kit), [0, H - 0.05, 0], 0.16) }
  return m
}

/** The captain's band: cloth that is wrapped around the rim, with an edge on both sides and a C toward the camera. */
function band(seat: Seat, kit: Colors, lift: number, nu: number): Mesh {
  const m = new Mesh(), low = 0.05, high = 0.16 + lift, R = DISC.radius, line: [number, number][] = [[1, low], [1.05, low + 0.012], [1.055, low + 0.04], [1.05, (low + high) / 2], [1.055, high - 0.04], [1.05, high - 0.012], [1, high]], nv = line.length - 1
  const at = (u: number, v: number): V3 => { const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, a = u * TAU, r = (line[i][0] + (line[i + 1][0] - line[i][0]) * f) * R * outline(seat, a) * (1 + 0.004 * Math.sin(a * 9)), y = line[i][1] + (line[i + 1][1] - line[i][1]) * f + 0.008 * Math.sin(a * 2 + 1); return [Math.cos(a) * r, y, Math.sin(a) * r] }
  m.skin(Math.min(nu, 64), nv, at, { seams: true, look: (_u, v) => ({ c: v * nv < 1.9 || v * nv > 4.1 ? kit.sign : kit.band, gloss: 0.15 }), uv: (u, v) => [u * TAU * R, v * 0.3] })
  for (const turn of [0, TAU / 3, -TAU / 3]) {
    const mid = (low + high) / 2, size = (high - low) * 0.26, points: V3[] = []
    for (let i = 0; i <= 10; i++) { const a = 0.75 + (i / 10) * (TAU - 1.5), x = (Math.cos(a) * size * 1.05) / R, q = Math.PI / 2 - x + turn, r = R * outline(seat, q) * 1.06; points.push([Math.cos(q) * r, mid + Math.sin(a) * size, Math.sin(q) * r]) }
    m.add(tube(points, 0.019, 5, { c: kit.sign, gloss: 0.3 }))
  }
  return m
}

const BRASS = linear('#f0b440')
/** A brass crown: a rolled foot, five wide points that lean out, and a clay ball on each. */
export function crown(kit: Colors): Mesh {
  const m = new Mesh(), points = 5, nu = 40, brass: Look = { c: BRASS, gloss: 0.8, metal: 1 }, warm = kit.a[0] > kit.a[2] * 2 && kit.a[1] < 0.3, felt = linear(warm ? '#28469c' : '#a81f33')
  const top = (a: number) => { const t = Math.abs((((a / TAU) * points) % 1 + 1) % 1 - 0.5) * 2; return 0.12 + 0.24 * t ** 1.3 }
  for (const inside of [false, true]) m.skin(nu, 4, (u, v) => { const a = u * TAU, y = v * top(a), r = 0.225 + y * 0.26 - (inside ? 0.02 : 0); return [Math.cos(a) * r, y, Math.sin(a) * r] }, { look: (_u, v) => ({ ...brass, c: inside ? dim(BRASS, 0.75) : BRASS, sky: inside ? 0.55 + 0.4 * v : 0.7 + 0.3 * v }), flip: inside })
  // A cushion of felt fills the crown, so that it reads from above.
  m.skin(20, 5, (u, v) => { const a = u * TAU, b = v * Math.PI / 2, r = 0.235 * Math.cos(b) * (1 + 0.05 * Math.cos(a * points)); return [Math.cos(a) * r, 0.07 + Math.sin(b) * 0.16, Math.sin(a) * r] }, { look: (_u, v) => ({ c: felt, gloss: 0.12, sky: 0.45 + 0.55 * v }), uv: (u, v) => [u, v * 0.4] })
  m.place(ball(0.045, 5, brass), [0, 0.25, 0])
  const loop = (r: number, y: number, w: number, look: Look) => m.add(tube(Array.from({ length: 29 }, (_, i) => [Math.cos((i / 28) * TAU) * r, y, Math.sin((i / 28) * TAU) * r] as V3), w, 6, look, false))
  loop(0.232, 0.02, 0.032, brass); loop(0.243, 0.088, 0.014, brass)
  for (let i = 0; i < points; i++) {
    const a = ((i + 0) / points) * TAU, r = 0.225 + 0.36 * 0.26, gem = (i + 0.5) / points * TAU
    m.place(ball(0.046, 6, { c: kit.a.every((x) => x > 0.5) ? kit.mark : mixed(kit.a, kit.b, i % 2 ? 1 : 0), gloss: 0.95 }), [Math.cos(a) * r, 0.37, Math.sin(a) * r])
    m.place(ball(0.027, 4, { c: kit.trim, gloss: 1 }), [Math.cos(gem) * 0.25, 0.056, Math.sin(gem) * 0.25])
  }
  return m
}
