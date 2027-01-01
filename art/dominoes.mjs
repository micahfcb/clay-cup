/**
 * The table in the team bus for dominoes: a felt mat in a walnut rim, a rack for the own hand, padded benches at the sides,
 * and a window at the far side with a verge that slides past.
 * Writes public/models/dominoes.bin (1: mat, 2: bus, 3: cloths in kit colours, 4: one stretch of the verge, PERIOD long) and
 * public/textures/dominoes.webp (red: sun, green: sky, blue: stitches above the middle, wear below it).
 * In 3 red says which colour of the kit, green whose place (0 own, 1 left, 2 far, 3 right), 60 apart, and blue how bright. Run: node art/dominoes.mjs [fast]
 */
import { fileURLToPath } from 'node:url'
import { BUS, PERIOD } from '../src/scene/grounds/dominoes/layout.ts'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { webp } from './lib/image.mjs'
import { fbm, smooth } from './lib/noise.mjs'
import { ball, block, bottle, brass, clay, dim, limb, linear, melt, Mesh, mixed, noise, random, skin, smoothWay, soccerBall, steel, TAU, tube, turned, wood } from './lib/things.mjs'

const { key, field, wide, far, near, round } = BUS, fast = process.argv.includes('fast'), rand = random(21), mat = new Mesh(), bus = new Mesh(), cloth = new Mesh(), verge = new Mesh(), count = {}
const note = (n) => { count[n] = [mat, bus, cloth, verge].reduce((a, m) => a + m.triangles, 0) }
const kit = (place, what, k = 1, gloss = .2) => ({ c: [(what * 60 / 255) ** 2, (place * 60 / 255) ** 2, (k * .5) ** 2], gloss })
const mid = (far + near) / 2, WALNUT = '#47240f'

/* ---------- The table ---------- */
/** A point on the outline of the table, moved in by `less`. u runs around once. */
function rim(u, less) {
  const w = wide - less, d = (near - far) / 2 - less, r = Math.max(round - less, .12), sides = [2 * (w - r), TAU / 4 * r, 2 * (d - r), TAU / 4 * r], total = 2 * sides.reduce((a, b) => a + b, 0)
  let s = (((u % 1) + 1) % 1) * total, half = 1; if (s >= total / 2) { s -= total / 2; half = -1 }
  let x, z
  if (s < sides[0]) { x = -w + r + s; z = -d } else if ((s -= sides[0]) < sides[1]) { const a = s / r; x = w - r + Math.sin(a) * r; z = -d + r - Math.cos(a) * r } else if ((s -= sides[1]) < sides[2]) { x = w; z = -d + r + s } else { const a = (s - sides[2]) / r; x = w - r + Math.cos(a) * r; z = d - r + Math.sin(a) * r }
  return [x * half, mid + z * half]
}
const IN = .36
{
  const felt = linear('#16473a'), N = fast ? 96 : 128
  mat.skin(N, 9, (u, v) => { const [x, z] = rim(u, IN); return [x * v, .006 * noise(x * v * 2, z * v * 2, 3) * (v < 1 ? 1 : 0), mid + (z - mid) * v] }, { flip: true, look: (_u, v, p) => ({ c: dim(felt, 1 + .16 * fbm(p[0] * .8, p[2] * .8, 5, 3)), gloss: .12, sky: v > .99 ? .7 : 1 }), uv: (_u, _v, p) => [p[0] * 1.5, p[2] * 1.5] })
  // The rim: a groove, a round wooden frame, an edge of cream rubber and the side.
  const line = [[IN + .02, -.03], [IN, .04], [IN - .05, .085], [.16, .1], [.07, .085], [.05, .07], [.02, .075], [-.02, .03], [0, -.06], [.08, -.3]], nv = line.length - 1, grain = wood(WALNUT, 0, 4)
  bus.skin(N + 32, nv, (u, v) => { const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, l = line[i][0] + (line[i + 1][0] - line[i][0]) * f, [x, z] = rim(u, l); return [x, line[i][1] + (line[i + 1][1] - line[i][1]) * f + .004 * noise(x * 2, z * 2, 8), z] }, { flip: true, seams: true, look: (u, v, p) => { const k = v * nv; if (k > 5 && k < 8) return clay('#e9dcc0', .6); const [, z] = rim(u, .2), flat = Math.abs(z - far) < .5 || Math.abs(z - near) < .5; return { ...grain(flat ? p : [p[2], p[1], p[0]]), gloss: .5 } }, uv: (u, v) => [u * 3, v * 1.2] })
}
note('table')
/* ---------- The rack of the own hand ---------- */
{
  const slope = Math.tan(BUS.lean), W = 5.85, top = (z) => BUS.rise - .012 - (z - BUS.rack) * slope, grain = wood('#56300f', 0, 9)
  // From the far edge over the slope to the lip that holds the tiles.
  const side = [[3.16, .0], [3.14, top(3.3) - .05], [3.2, top(3.3) + .05], [3.27, top(3.3) + .03], [3.32, top(3.32)], [4.0, top(4.0)], [4.6, top(4.6)], [5.2, top(5.2)], [5.23, top(5.2) + .09], [5.31, top(5.2) + .1], [5.36, top(5.2) + .04], [5.38, -.05]], nv = side.length - 1
  const at = (u, v) => { const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, x = (u - .5) * 2, k = Math.abs(x) > .985 ? (Math.abs(x) - .985) / .015 : 0; return [x * W, (side[i][1] + (side[i + 1][1] - side[i][1]) * f) * (1 - .35 * k * k) + .004 * noise(x * 9, t, 2), side[i][0] + (side[i + 1][0] - side[i][0]) * f] }
  bus.skin(0, nv, at, { us: [0, .004, .012, ...Array.from({ length: 23 }, (_, i) => (i + 1) / 24), .988, .996, 1], look: (_u, _v, p) => ({ ...grain(p), gloss: .5 }), uv: (_u, _v, p) => [p[0] * .25, p[2] * 1.6] })
  for (const s of [-1, 1]) bus.place(block(.1, .5, 2.16, .04, (p) => grain([p[2], p[1], p[0]]), [1, 1, 6], false, { light: true, skip: ['-y'] }), [s * (W - .01), top(4.25) - .17, 4.26], 0, 1, .23)
  // The lining wears the kit: two stripes and a seam.
  cloth.skin(40, 9, (u, v) => { const z = 3.36 + v * 1.8, x = (u - .5) * 2 * (W - .14); return [x, top(z) + .012 + .006 * noise(x * 2, z * 3, 7), z] }, { seams: true, vs: [0, .05, .1, .16, .4, .6, .84, .9, .95, 1], look: (_u, v) => kit(0, v < .05 || v > .95 ? 0 : v < .1 || v > .9 ? 3 : v < .16 || v > .84 ? 1 : 0, 1) })
}
/* ---------- Cloths under the other hands, and the tray of the pile ---------- */
cloth.skin(30, 9, (u, v) => { const x = -5.25 + u * 8.7, z = BUS.shelf + (v - .5) * 1.22; return [x, .03 + .012 * Math.sin(x * 1.3) * Math.sin(v * 3) + .005 * noise(x * 3, z * 3, 7) - (v < .01 || v > .99 || u < .002 || u > .998 ? .03 : 0), z] }, { seams: true, us: [0, .006, .03, ...Array.from({ length: 23 }, (_, i) => .04 + i / 23 * .93), .994, 1], vs: [0, .03, .1, .15, .4, .6, .85, .9, .97, 1], look: (u, v) => kit(2, v < .1 || v > .9 || u < .006 || u > .994 ? 3 : v < .15 || v > .85 ? 1 : 0, 1) })
{
  const w = 2.0, d = 1.26, m = new Mesh(), grain = wood('#8a5836', 0, 3)
  m.place(block(w, .05, d, .02, clay('#d9c7a2', .2), [4, 1, 3], false, { light: true, skip: ['-y'] }), [0, .022, 0])
  for (const s of [-1, 1]) { m.place(block(w + .1, .16, .1, .04, grain, [6, 1, 1], false, { light: true, skip: ['-y'] }), [0, .07, s * d / 2]); m.place(block(.1, .17, d, .04, (p) => grain([p[2], p[1], p[0]]), [1, 1, 4], false, { light: true, skip: ['-y'] }), [s * w / 2, .07, 0]) }
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.place(ball(.035, 4, brass(), .5), [a * w / 2, .155, b * d / 2])
  bus.place(m, [BUS.pile, 0, BUS.shelf])
}
note('rack')
/* ---------- Padded benches ---------- */
const LEATHER = linear('#a05a2c'), CREAM = clay('#eee2c8', .5)
/** A cushion with a soft top that is quilted across. It stands from x0 to x1 and z0 to z1. */
function cushion(x0, x1, z0, z1, top, tall, every, along = true) {
  const w = x1 - x0, d = z1 - z0, nu = Math.round(w * 2.4) + 2, nv = Math.round(d * 3.5) + 2, soft = .16, cut = (n, l) => [0, .02 / l, .07 / l, .16 / l, ...Array.from({ length: n - 1 }, (_, i) => .16 / l + (i + 1) / n * (1 - .32 / l)), 1 - .16 / l, 1 - .07 / l, 1 - .02 / l, 1]
  const at = (u, v) => { const a = Math.min(Math.max(u, 0), 1) * w, b = Math.min(Math.max(v, 0), 1) * d, e = Math.min(a, w - a), f = Math.min(b, d - b), k = (q) => (q > soft ? 0 : 1 - Math.sqrt(1 - (1 - q / soft) ** 2)), s = along ? b : a, seam = Math.abs(((s / every) % 1 + 1) % 1 - .5) * 2; return [x0 + a, top - tall * Math.min(1, k(e) + k(f)) - .05 * smooth(.8, 1, seam) * (e > .05 && f > .05 ? 1 : 0) + .012 * noise(a * 1.3, b * 1.3, x0), z0 + b] }
  bus.skin(nu, nv, at, { us: cut(nu, w), vs: cut(nv, d), look: (u, v, p) => { const s = along ? v * d : u * w, seam = Math.abs(((s / every) % 1 + 1) % 1 - .5) * 2; return { c: dim(LEATHER, (1 + .14 * fbm(p[0], p[2], 6, 2)) * (1 - .35 * smooth(.86, 1, seam))), gloss: .7 } }, uv: (_u, _v, p) => [p[0] * .8, (p[2] + p[1]) * .8] })
  const r = .035, y = top - .05, loop = []; for (const [x, z] of [[x0 + .05, z0 + .05], [x1 - .05, z0 + .05], [x1 - .05, z1 - .05], [x0 + .05, z1 - .05], [x0 + .05, z0 + .05]]) loop.push([x, y, z]); bus.add(tube(smoothWay(loop.flatMap((p, i) => i ? [[(loop[i - 1][0] * 9 + p[0]) / 10, y, (loop[i - 1][2] * 9 + p[2]) / 10], [(loop[i - 1][0] + p[0] * 9) / 10, y, (loop[i - 1][2] + p[2] * 9) / 10]] : []), 3), r, 5, CREAM, false))
}
for (const s of [-1, 1]) {
  const [a, b] = s < 0 ? [-8.75, -6.3] : [6.3, 8.75]; cushion(a, b, -4.5, 5.9, BUS.bench, .5, 1.16)
  // The backrest and the row behind it, for wide screens.
  const [c, d] = s < 0 ? [-9.55, -8.8] : [8.8, 9.55]; cushion(c, d, -4.5, 5.9, 1.05, 1.4, 1.16)
  const [e, f] = s < 0 ? [-12.2, -9.7] : [9.7, 12.2]; cushion(e, f, -4.5, 5.9, .1, .5, 2.6)
  cloth.skin(7, 20, (u, v) => { const x = s * (6.34 + u * 1.12), z = BUS.mid + .09 + (v - .5) * 4.0; return [x, BUS.bench + .018 + .008 * noise(x * 3, z * 2, 9) - .03 * smooth(.06, 0, u), z] }, { flip: s < 0, seams: true, us: [0, .05, .1, .16, .5, .84, .9, 1], vs: [0, .012, ...Array.from({ length: 17 }, (_, i) => .03 + i / 16 * .94), .988, 1], look: (u, v) => kit(s < 0 ? 1 : 3, u < .1 || u > .9 || v < .012 || v > .988 ? 3 : u < .16 || u > .84 ? 1 : 0, 1) })
}
cushion(-9, 9, 5.72, 7.6, -.1, .5, 2.25, false)
bus.place(block(26, .1, 14, .03, clay('#3a3438', .3), [8, 1, 5], false, { light: true, skip: ['-y'] }), [0, -1.4, .6])
note('benches')
/* ---------- The window ---------- */
const WALL = -4.78
bus.place(block(25, 1.3, .3, .05, clay('#cbbd9f', .5), [40, 2, 1], false, { light: true, skip: ['-y'] }), [0, -.72, WALL - .06])
bus.add(tube([[-12.5, -.05, WALL - .1], [12.5, -.05, WALL - .1]].flatMap(([x, y, z], i) => i ? [] : Array.from({ length: 30 }, (_, k) => [x + k / 29 * 25, y, z])), .05, 6, clay('#2d2b30', .5), false))
for (const x of [-9.45, -5.72, 5.72, 9.45]) { bus.place(block(.3, 3.2, .26, .08, clay('#d8cdb6', .5), [1, 8, 1], false, { light: true }), [x, 1.5, WALL - .1]); for (const s of [-1, 1]) bus.add(tube([[x + s * .17, .1, WALL - .04], [x + s * .17, 3, WALL - .04]], .04, 5, clay('#2d2b30', .5), false)) }
bus.add(tube([[-1.9, -.06, WALL - .05], [-1.9, 3, WALL - .05]], .055, 7, steel('#9aa2a9'), false)); bus.add(tube([[1.9, -.06, WALL - .05], [1.9, 3, WALL - .05]], .055, 7, steel('#9aa2a9'), false))
/** A gathered curtain. */
const curtain = (x0, x1, seed) => bus.skin(Math.round(Math.abs(x1 - x0) * 22), 6, (u, v) => { const x = x0 + (x1 - x0) * u, f = Math.sin(u * Math.abs(x1 - x0) * 11 + seed) * .11; return [x + .05 * Math.sin(v * 3 + seed), .06 + (1 - v) * 2.9, WALL + .24 + f * (.5 + .5 * v) + .05 * Math.sin(v * 4 + u * 6)] }, { flip: false, look: (u, v) => ({ c: dim(linear(v > .93 ? '#eee2c8' : '#c2503a'), 1 + .18 * Math.sin(u * Math.abs(x1 - x0) * 11 + seed)), gloss: .2 }) })
curtain(-6.6, -5.45, 0); curtain(5.45, 6.6, 2); curtain(-10.2, -9.2, 4); curtain(9.2, 10.2, 1)
note('window')
/* ---------- Things that travel along. They lie beside the table and never on it ---------- */
const put = (m, x, z, y, yaw = 0, s = 1, pitch = 0, roll = 0) => bus.place(m, [x, y, z], yaw, s, pitch, roll), B = BUS.bench
const phones = () => { const m = new Mesh(), ink = clay('#2b2a33', .7); m.add(tube(Array.from({ length: 13 }, (_, i) => { const a = Math.PI * i / 12; return [Math.cos(a) * .3, .07, -Math.sin(a) * .36] }), .035, 7, clay('#e9dcc0', .6))); for (const s of [-1, 1]) { m.place(turned([[0, -.06], [.13, -.06], [.15, 0], [.13, .06], [0, .06]], 14, ink), [s * .3, .15, .03], 0, 1, 0, TAU / 4); m.place(turned([[0, 0], [.09, 0], [.08, .03], [0, .035]], 12, clay('#d9452f', .6)), [s * .37, .15, .03], 0, 1, 0, -s * TAU / 4) } return m }
const magazine = (hex) => { const m = new Mesh(); m.place(block(.62, .035, .82, .012, clay('#f2ead8', .5), [1, 1, 1], false, { light: true }), [0, .018, 0]); m.place(block(.6, .012, .8, .005, (p) => clay(p[2] < -.22 ? '#f2ead8' : hex, .6), [1, 1, 7], false, { light: true }), [.005, .042, .005]); m.place(soccerBall(.15, clay('#f2ead8', .5), clay('#2b2a33', .5), 1), [0, .0, .12], 0, 1); return m }
const bag = (hex) => { const m = skin(melt(.08, limb([[-.55, .26, 0, .25], [.55, .26, 0, .25]]), limb([[-.5, .14, .05, .15], [.5, .14, .05, .15]])), [-.9, -.05, -.36, .9, .58, .4], .07, (p) => ({ c: linear(Math.abs(p[0]) > .46 ? '#ece0c6' : hex), gloss: .35 })); for (const z of [-.14, .14]) m.add(tube(smoothWay([[-.3, .48, z], [-.2, .62, z * 1.6], [.2, .62, z * 1.6], [.3, .48, z]], 4), .03, 6, clay('#2b2a33', .5))); return m }
put(phones(), 7.95, 3.5, B, .5); put(magazine('#2f8f8a'), -8.1, -2.9, B, .25); put(bottle('#3c8fb0', .62), 8.25, -3.3, B, 0, 1.15); put(bag('#2f6d8f'), -7.9, 4.2, B, 1.2); put(soccerBall(.3, clay('#f0e8d6', .5), clay('#2b2b33', .5), 2), 8.1, 2.1, B, .7)
put(bag('#c2503a'), 11, 1.4, .1, .3, 1.1); put(soccerBall(.28, clay('#f2d256', .5), clay('#2b2b33', .5), 2), -11, -1.2, .1, .4); put(magazine('#d9a032'), -10.9, 2.6, .1, -.4)
note('things')

/* ---------- The verge outside: one stretch that repeats ---------- */
{
  const Y = -.6, Z0 = -5.0, Z1 = -7.1, grass = [linear('#5c8c38'), linear('#78a244')], loop = (x) => x / PERIOD * TAU
  /** Noise that has no seam after one stretch. */
  const ring = (x, z, k, s) => noise(Math.cos(loop(x)) * PERIOD / TAU * k, Math.sin(loop(x)) * PERIOD / TAU * k + z * k, s), hill = (x, z) => Y + .07 * ring(x, z, 1.1, 3) + .03 * ring(x, z, 3, 5)
  const way = (x) => -5.72 + .1 * Math.sin(loop(x) * 2) + .05 * Math.sin(loop(x) * 5)
  verge.skin(96, 9, (u, v) => { const x = u * PERIOD, z = Z0 + v * (Z1 - Z0), d = Math.abs(z - way(x)); return [x, hill(x, z) - .04 * smooth(.2, .12, d), z] }, { flip: true, look: (_u, _v, p) => { const d = Math.abs(p[2] - way(p[0])), path = smooth(.16, .11, d), n = ring(p[0], p[2], 1.6, 8); return { c: mixed(dim(mixed(grass[0], grass[1], smooth(-.2, .25, ring(p[0], p[2], .9, 2))), 1 + n * .25), linear('#d8b47c'), path), gloss: .25 } } })
  const add = (m, x, z, yaw = 0, s = 1, y = 0) => verge.place(m, [x, hill(x, z) + y, z], yaw, s)
  const tree = (r, hex) => { const m = new Mesh(); for (let i = 0; i < 5; i++) { const a = i * 2.4, d = r * .55 * Math.sqrt(i / 5); m.place(ball(r * (.75 - i * .06), i ? 4 : 5, { c: dim(linear(hex), .9 + i * .05), gloss: .3 }, .9), [Math.cos(a) * d, r * 1.3 + i * .03, Math.sin(a) * d]) } m.add(tube([[0, 0, 0], [0, r, 0]], r * .2, 5, wood('#7a5233', 1), false)); return m }
  const sheep = () => { const m = new Mesh(), wool = clay('#f4ecdb', .2), ink = clay('#3a3236', .4); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; m.place(ball(.095, 3, wool), [Math.cos(a) * .14, .2 + .03 * Math.sin(i * 5), Math.sin(a) * .08]) } m.place(ball(.13, 4, wool, .8), [0, .25, 0]); m.place(ball(.065, 4, ink, 1.1), [.25, .24, 0]); for (const s of [-1, 1]) { m.place(ball(.028, 3, ink, .5), [.23, .29, s * .07]); for (const x of [-.1, .1]) m.add(tube([[x, 0, s * .07], [x, .16, s * .07]], .022, 4, ink, false)) } return m }
  const post = () => turned([[0, 0], [.035, 0], [.035, .22], [.035, .221], [.035, .3], [.035, .301], [.03, .36], [0, .37]], 7, (_a, k) => clay(k > 3.5 && k < 5 ? '#d9402c' : '#f5efe0', .5))
  /** A cyclist, seen from above: wheels, a back in a shirt, a helmet. */
  const rider = (hex) => { const m = new Mesh(), ink = clay('#2b2a33', .5); for (const x of [-.2, .2]) m.place(turned([[0, -.016], [.1, -.016], [.115, 0], [.1, .016], [0, .016]], 12, ink), [x, .115, 0], 0, 1, TAU / 4); m.add(tube([[-.2, .12, 0], [0, .2, 0], [.18, .22, 0]], .018, 5, clay('#f2d256', .7))); m.add(tube([[-.1, .28, 0], [.02, .4, 0], [.08, .42, 0]], (t) => .065 - .015 * t, 7, clay(hex, .5))); for (const s of [-1, 1]) { m.add(tube([[.07, .4, s * .05], [.18, .28, s * .07]], .02, 4, clay('#e9b48a', .4))); m.add(tube([[-.08, .27, s * .04], [.03, .2, s * .05], [-.02, .08, s * .05]], .028, 5, ink)) } m.place(ball(.062, 5, clay('#e9b48a', .4)), [.13, .48, 0]); m.place(ball(.07, 5, clay('#f4efe2', .8), .8), [.12, .51, 0]); return m }
  const q = random(5), greens = ['#4d8a35', '#5f9a38', '#3f7b3c', '#7aa83e']
  for (const [x, z, r] of [[1.1, -6.1, .3], [2.0, -5.3, .15], [5.1, -6.12, .34], [5.8, -6.0, .22], [9.2, -5.3, .16], [10.6, -6.1, .3], [14.1, -6.12, .36], [14.9, -6.0, .24], [17.6, -5.3, .15], [19.4, -6.1, .32], [22.6, -6.1, .3], [23.2, -5.98, .2]]) add(tree(r, greens[Math.floor(q() * 4)]), x, z, q() * 6)
  for (const [x, z, a] of [[3.1, -5.34, .4], [3.75, -5.42, 2.6], [7.2, -6.0, -.3], [12.3, -5.36, 3.4], [12.9, -5.28, .2], [13.0, -6.0, 1.1], [20.9, -5.34, 2.9], [21.5, -5.4, .5]]) add(sheep(), x, z, a, .95)
  for (let i = 0; i < 8; i++) { const x = 1.5 + i * 3; add(post(), x, way(x) + .2, 0) }
  add(rider('#d9452f'), 7.9, way(7.9), .06, .95); add(rider('#2f6fb0'), 8.65, way(8.65), .02, .95); add(rider('#f2c230'), 17.0, way(17), -.04, .95)
  for (let i = 0; i < 46; i++) { const x = q() * PERIOD, z = -5.15 - q() * 1.5; if (Math.abs(z - way(x)) < .2) continue; add(ball(.035, 2, clay(['#f4efe2', '#f2d24a', '#e0614a'][i % 3]), .5), x, z, 0, 1, .03) }
}
note('verge')

/* ---------- Light ---------- */
const veil = new Mesh(), all = new Mesh().add(bus).add(mat).add(cloth), o = { key, wide: .03, suns: fast ? 12 : 32, skies: fast ? 20 : 64, far: 3 }
// Racks for luggage above the benches keep the sides calm. Nobody sees them.
for (const s of [-1, 1]) veil.place(block(2.2, .1, 12, .03, clay('#808080')), [s * 11.4, 4.2, 0])
const lit = new Mesh().add(all).add(veil), copies = new Mesh().add(bus); for (const x of [-1, 0, 1]) copies.place(verge, [x * PERIOD, 0, 0])
const shine = (m, sun, sky) => { for (let i = 0; i < m.points; i++) { m.surf[i * 4] = (m.surf[i * 4] ?? 1) * (.14 + .86 * sky[i]); m.surf[i * 4 + 1] = sun[i] } }
for (const m of [bus, cloth]) { const { sun, sky } = await bake(lit, m.pos, m.nor, { ...o, lift: .012 }); shine(m, sun, sky) }
// The verge moves, so only its own things throw shade on it.
{ const own = new Mesh(); for (const x of [-1, 0, 1]) own.place(verge, [x * PERIOD, 0, 0]); const { sun, sky } = await bake(own, verge.pos, verge.nor, { ...o, lift: .012 }); shine(verge, sun, sky) }
{
  const W = fast ? 768 : 1408, H = Math.round(W * field[3] / field[2]), w = W >> 1, h = H >> 1, points = [], normals = []
  // Tiles look for their light where their sun ray would meet the height 0. On the rack, the benches and the tray that is a place inside the wood, so here the ray is followed up to the open.
  const floor = (x, z) => (z > 3.14 && z < 5.38 && Math.abs(x) < 5.9 ? Math.max(BUS.rise - (z - BUS.rack) * Math.tan(BUS.lean), 0) : Math.abs(x) > 6.2 ? 0 : Math.abs(z - BUS.shelf) < .7 ? .06 : 0)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = field[0] + (i + .5) / w * field[2], z = field[1] + (j + .5) / h * field[3]; let y = .5; while (y > 0 && y > floor(x + key[0] / key[1] * y, z + key[2] / key[1] * y)) y -= .02; y = Math.max(y, 0) + .035; points.push(x + key[0] / key[1] * y, y, z + key[2] / key[1] * y); normals.push(0, 1, 0) }
  const { sun, sky } = await bake(new Mesh().add(bus).add(cloth).add(veil), points, normals, o), out = new Uint8Array(W * H * 3)
  const at = (a, u, v) => { const x = Math.min(Math.max(u * w - .5, 0), w - 1.001), y = Math.min(Math.max(v * h - .5, 0), h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - g) + (a[(j + 1) * w + i] * (1 - f) + a[(j + 1) * w + i + 1] * f) * g }
  const line = (d, t) => smooth(t + .012, t - .012, Math.abs(d)), M = BUS.mid
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + .5) / W, v = (j + .5) / H, x = field[0] + u * field[2], z = field[1] + v * field[3], k = (j * W + i) * 3, X = Math.abs(x), Z = z - M
    // A pitch in cream thread: border, half-way line, circle and boxes.
    let s = Math.max(line(X - 5.5, .02) * (Math.abs(Z) < 3.12 ? 1 : 0), line(Math.abs(Z) - 3.1, .02) * (X < 5.52 ? 1 : 0), line(x, .02) * (Math.abs(Z) < 3.1 ? 1 : 0), line(Math.hypot(x, Z) - 1.35, .02), line(X - 4.15, .02) * (Math.abs(Z) < 1.75 ? 1 : 0), line(Math.abs(Z) - 1.75, .02) * (X > 4.13 && X < 5.5 ? 1 : 0), smooth(.075, .05, Math.hypot(x, Z)))
    const dash = .5 + .5 * Math.sin((X > 5.4 || Math.abs(x) < .1 || Math.abs(X - 4.15) < .05 ? z : x) * 34); s *= .55 + .45 * smooth(.15, .5, dash)
    const worn = .16 * smooth(.1, .5, fbm(x * .9, z * .9, 11, 3))
    out[k] = Math.round(at(sun, u, v) * 255); out[k + 1] = Math.round(at(sky, u, v) * 255); out[k + 2] = Math.round(Math.min(Math.max(.5 + s * .21 - worn * .5 * (1 - s), 0), 1) * 255)
  }
  webp(fileURLToPath(new URL('../public/textures/dominoes.webp', import.meta.url)), out, W, H, ['-q', '84', '-sharp_yuv', '-m', '6'])
}
let before = 0; for (const [n, t] of Object.entries(count)) { console.log(' ', n, t - before); before = t }
save(fileURLToPath(new URL('../public/models/dominoes.bin', import.meta.url)), [mat, bus, cloth, verge])
