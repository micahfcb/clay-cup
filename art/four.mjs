/**
 * The goal mouth for four in a row: a standing goal with seven lanes, a net, worn turf, and a village ground at dusk.
 * Writes public/models/four.bin (1: turf, 2: everything that stands) and public/textures/four.webp (red: light, green: sky,
 * blue: paint above the middle, dirt below it). Run: node art/four.mjs [fast]
 */
import { fileURLToPath } from 'node:url'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { webp } from './lib/image.mjs'
import { fbm, smooth } from './lib/noise.mjs'
import { add, ball, block, brass, clay, dim, egg, limb, linear, melt, Mesh, mixed, noise, random, skin, soccerBall, steel, TAU, tube, turned, unit, wood } from './lib/things.mjs'
import { GOAL } from '../src/scene/grounds/four/layout.ts'

const { key, field, foot: FOOT, front: FRONT, back: BACK, hole: HOLE, post: POST, bar: BAR } = GOAL, fast = process.argv.includes('fast'), rand = random(8)
const ground = new Mesh(), things = new Mesh(), far = new Mesh(), count = {}, K = unit(key)
const part = (name, make) => { const a = things.triangles + far.triangles + ground.triangles; make(); count[name] = things.triangles + far.triangles + ground.triangles - a }
const put = (m, at, yaw = 0, scale = 1, pitch = 0, roll = 0) => things.place(m, at, yaw, scale, pitch, roll)

/* ---------- The panel: seven lanes of clay with six rolled holes each ---------- */
const PANEL = linear('#1f575c'), RIM = linear('#4f9a90')
part('panel', () => {
  for (let lane = 0; lane < 7; lane++) {
    const tone = 1 + (rand() - .5) * .16
    for (let row = 0; row < 6; row++) {
      const cx = lane - 3, cy = FOOT + .5 + row, off = [(rand() - .5) * .012, (rand() - .5) * .012], phase = rand() * 9
      // [kind, place, depth, zone]: s is the share of the way from the edge of the cell to the rim, r is a radius.
      const line = [['s', 0, 0, 0], ['s', .18, 0, 0], ['s', .6, 0, 0], ['r', .486, .002, 0], ['r', .476, .02, 1], ['r', .455, .024, 1], ['r', HOLE, -.03, 2], ['r', HOLE + .004, BACK - FRONT, 2]], n = line.length - 1
      const at = (u, v) => {
        const t = Math.min(Math.max(v, 0), 1) * n, i = Math.min(Math.floor(t), n - 1), f = t - i, a = u * TAU, c = Math.cos(a), s = Math.sin(a), S = .5 / Math.max(Math.abs(c), Math.abs(s))
        const one = ([kind, x, z]) => [kind === 's' ? S + (.486 - S) * x : x * (1 + .004 * Math.sin(a * 3 + phase)), z], A = one(line[i]), B = one(line[i + 1]), r = A[0] + (B[0] - A[0]) * f, z = A[1] + (B[1] - A[1]) * f
        const k = smooth(.49, .474, r), x = c * r + off[0] * k, y = s * r + off[1] * k
        // A seam between the lanes, and clay that was pressed by hand.
        return [cx + x, cy + y, FRONT + z - .035 * smooth(.455, .5, Math.abs(x)) + .008 * noise((cx + x) * 2.3, (cy + y) * 2.3, 4) * (v > .9 ? 0 : 1)]
      }
      things.skin(24, n, at, { seams: true, flip: true, look: (_u, v) => { const zone = line[Math.min(Math.floor(v * n), n - 1)][3]; return { c: zone === 1 ? dim(RIM, tone) : zone === 2 ? dim(PANEL, .8 * tone) : dim(PANEL, tone), gloss: .45 } }, uv: (_u, _v, p) => [p[0] * .9 + lane * .37, p[1] * .9 + p[2]] })
    }
  }
})
/* ---------- The goal: round white posts, a bar with seven brass cradles, a beam of wood ---------- */
const white = (p) => { const chip = noise(p[0] * 3.1, p[1] * 3.1, 5 + p[2] * 3); return { c: chip > .62 ? linear('#9a8f86') : dim(linear('#efe8d8'), 1 - .1 * noise(p[0], p[1] * 2, 2) - .25 * smooth(.7, 0, p[1])), gloss: .5 } }
part('goal', () => {
  const way = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a.map((v, k) => v + (b[k] - v) * i / n))
  for (const s of [-1, 1]) {
    things.add(tube(way([s * POST, -.05, .02], [s * POST, BAR, .02], 14), .265, 16, (_t, p) => white(p), false)); put(ball(.275, 8, (p) => white([p[0] + s * POST, p[1] + BAR, 0])), [s * POST, BAR, .02])
    put(turned([[0, 0], [.42, 0], [.43, .05], [.36, .1], [.3, .13], [.29, .2], [.26, .21]], 20, brass('#c98f38')), [s * POST, -.01, .02])
  }
  things.add(tube(way([-POST, BAR, .02], [POST, BAR, .02], 16), .255, 16, (_t, p) => white([p[1] * 3, p[0], 1]), false))
  for (let i = -3; i <= 3; i++) {
    const ring = (r, y, w, sides, c) => things.add(tube(Array.from({ length: 19 }, (_, k) => [i + Math.cos(k / 18 * TAU) * r, y, .02 + Math.sin(k / 18 * TAU) * r]), w, sides, brass(c), false))
    ring(.325, BAR + .3, .05, 6, '#eab14a'); ring(.3, BAR + .225, .04, 4, '#a8712a')
  }
  // Beam below the lanes.
  const beam = block(7.16, .34, .56, .04, wood('#9a6a3e', 0, 3), [22, 1, 2]); for (let i = 0; i < beam.uv.length; i += 2) { beam.uv[i] *= .12; beam.uv[i + 1] *= 1.7 }
  put(beam, [0, FOOT - .175, 0]); for (let i = -3; i <= 4; i++) put(ball(.05, 6, brass('#e8b452'), .7), [i - .5 + (i === -3 ? .12 : i === 4 ? -.12 : 0), FOOT - .17, .275])
  // Bars that carry the net.
  for (const s of [-1, 1]) things.add(tube([[s * POST, BAR, 0], [s * POST, BAR - .05, -.55], [s * POST, BAR - .25, -1.05], [s * POST, 3.2, -1.95], [s * POST, 0, -2.75]], .06, 6, steel('#b9c0c8')))
  things.add(tube([[-POST, .06, -2.75], [POST, .06, -2.75]], .05, 6, steel('#b9c0c8')))
})
part('net', () => {
  const cord = (p) => ({ c: dim(linear('#e9dfcb'), .9 + .2 * noise(p[0] * 2, p[1] * 2, 3)), gloss: .2 }), side = [[0, BAR - .1], [-.55, BAR - .08], [-1.05, BAR - .3], [-1.95, 3.2], [-2.75, .05]], lens = side.map(() => 0)
  for (let i = 1; i < side.length; i++) lens[i] = lens[i - 1] + Math.hypot(side[i][0] - side[i - 1][0], side[i][1] - side[i - 1][1])
  const L = lens.at(-1), back = (x, s) => { let i = 0; while (i < side.length - 2 && lens[i + 1] < s) i++; const f = (s - lens[i]) / (lens[i + 1] - lens[i]), sag = .22 * Math.sin(Math.PI * Math.min(s / L, 1)) * Math.cos(x / POST * 1.5) + .05 * noise(x * .8, s * .8, 9); return [x + .03 * noise(x * 2, s * 2, 1), side[i][1] + (side[i + 1][1] - side[i][1]) * f, side[i][0] + (side[i + 1][0] - side[i][0]) * f - sag] }
  // Diamonds, as in an old net.
  const step = .62, W = POST * 2
  for (const way of [-1, 1]) for (let c = -L; c < W; c += step) { const points = []; for (let k = 0; k <= 13; k++) { const s = k / 13 * L, x = way > 0 ? -POST + c + s : POST - c - s; if (Math.abs(x) <= POST) points.push(back(x, s)) } if (points.length > 1) things.add(tube(points, .021, 3, (_t, p) => cord(p), false)) }
  for (const s of [-1, 1]) for (let k = 1; k < 9; k++) { const q = k / 9, y = BAR * (1 - q), z = -.7 - 2 * q; things.add(tube([[s * POST, y, 0], [s * (POST + .03), y - .05, z / 2], [s * POST, y, z]], .018, 3, (_t, p) => cord(p), false)) }
})

/* ---------- Turf: two greens in wide stripes, worn to mud in front of the goal ---------- */
const mudAt = (x, z) => smooth(-.12, .3, .62 - Math.hypot(x / 4.6, (z - .55) / 1.5) + .5 * fbm(x * .9, z * 1.4, 3, 3))
part('turf', () => {
  const nx = 62, nz = 32, A = linear('#35603a'), B = linear('#5f8f45'), MUD = linear('#7d5f49'), WET = linear('#5d4437')
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = field[0] + i / nx * field[2], z = field[1] + j / nz * field[3], n = fbm(x * .7, z * .7, 1, 3), stripe = smooth(-.1, .1, Math.sin(x * 1.6 + n * .5)), mud = mudAt(x, z)
    const c = mixed(dim(mixed(A, B, stripe * .7), 1 + n * .25), mixed(MUD, WET, smooth(0, .4, fbm(x * 1.8, z * 2.2, 8, 2))), mud), y = -.02 - .05 * mud + .05 * fbm(x * 1.5, z * 1.5, 6, 2)
    ground.point([x, y, z], unit([-.3 * noise(x * 3, z * 3, 4), 1, -.3 * noise(x * 3, z * 3, 14)]), { c, gloss: .08 + .5 * mud }, [x * .5, z * .5])
  }
  const id = (i, j) => j * (nx + 1) + i; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) ground.idx.push(id(i, j), id(i + 1, j + 1), id(i + 1, j), id(i, j), id(i, j + 1), id(i + 1, j + 1))
})
part('grass', () => {
  // A blade is a flat leaf that faces the camera.
  const blade = (x, z, h, lean, c) => { const ids = []; for (const [t, w] of [[0, .032], [.5, .026], [1, 0]]) for (const d of w ? [-1, 1] : [0]) ids.push(things.point([x + lean * h * t * t + d * w, -.04 + h * t, z + .1 * h * t], unit([d * .5, .55, .8]), { c: dim(c, .5 + .65 * t), gloss: .35 }, [x + d * w, h * t])); things.idx.push(ids[0], ids[1], ids[3], ids[0], ids[3], ids[2], ids[2], ids[3], ids[4]) }
  const tuft = (x, z, tall) => { for (let i = 0; i < 9; i++) blade(x + (rand() - .5) * .3, z + (rand() - .5) * .16, tall * (.45 + rand() * .75), (rand() - .5) * 1.3, dim(linear(['#4f7f3a', '#6c9a45', '#3c6636'][i % 3]), .85 + rand() * .3)) }
  for (let i = 0; i < 220; i++) { const x = (rand() - .5) * 20, z = -2.6 + rand() * 4.2; if (mudAt(x, z) > .25 || Math.abs(x) < 3.4 && Math.abs(z) < .32) continue; tuft(x, z, .1 + rand() * .12) }
  for (const [x, z, t] of [[-4.2, .2, .38], [-3.55, .42, .26], [4.2, .25, .34], [3.6, .45, .24], [-4.3, -.3, .3], [4.4, -.2, .34], [5.6, .9, .3], [-6.1, .7, .32]]) for (let k = 0; k < 3; k++) tuft(x + (rand() - .5) * .3, z + (rand() - .5) * .2, t)
})

/* ---------- Beside the goal ---------- */
part('basket', () => {
  const m = new Mesh(), slat = (i) => wood(['#a8763f', '#b98549', '#8f6234'][i % 3], 0, i)
  for (let y = 0; y < 3; y++) for (const z of [-.42, .42]) m.place(block(1.12, .19, .05, .018, slat(y), [3, 1, 1], false, { light: true }), [0, .14 + y * .23, z])
  for (let y = 0; y < 3; y++) for (const x of [-.55, .55]) m.place(block(.05, .19, .84, .018, wood('#9c6c3a', 2, y), [1, 1, 3], false, { light: true }), [x, .14 + y * .23, 0])
  for (const x of [-.52, .52]) for (const z of [-.39, .39]) m.place(block(.08, .74, .08, .02, wood('#7d5530', 1, 2), [1, 2, 1], false, { light: true }), [x, .37, z])
  const old = clay('#c98a4e', .6), cream = clay('#efe4cd', .5), ink = clay('#2f2b36', .5), plum = clay('#7b3a4a', .5)
  m.place(soccerBall(.33, cream, ink, 2), [-.24, .66, .12], .4, 1, .5); m.place(soccerBall(.33, old, clay('#8a5730', .6), 2), [.28, .68, -.1], 1.1, 1, .2); m.place(soccerBall(.33, cream, plum, 2), [.05, 1.14, .02], 2, 1, .9)
  put(m, [-5.02, 0, .15], .22)
})
part('ladder', () => {
  const a = [4.98, 0, 1.0], b = [4.62, 7.1, .12], at = (t, s) => [a[0] + (b[0] - a[0]) * t + s * .31 * (1 - .14 * t), a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  for (const s of [-1, 1]) things.add(tube(Array.from({ length: 7 }, (_, i) => at(i / 6, s)), .062, 6, (_t, p) => wood('#b07a42', 1, s + 2)(p)))
  for (let i = 0; i < 12; i++) { const t = .07 + i * .08; things.add(tube([at(t, -1.12), at(t, 1.12)], .042, 5, (_t, p) => wood('#c08c50', 0, i)(p))) }
  // Goalkeeper's gloves over a rung.
  for (const s of [-1, 1]) {
    const mitt = melt(.05, egg([0, -.2, 0], [.13, .15, .06]), ...[-.085, -.03, .03, .085].map((x, i) => limb([[x, -.28, 0, .042], [x * 1.25, -.42 - (i === 1 || i === 2 ? .04 : 0), .01, .036]])), limb([[.1 * s, -.16, 0, .045], [.19 * s, -.26, .02, .038]]), limb([[0, -.08, 0, .1], [0, .02, 0, .11]]))
    const t = .07 + 6 * .08, q = at(t, s * .66); put(skin(mitt, [-.26, -.54, -.16, .26, .16, .16], .036, (p) => ({ c: linear(p[1] > -.06 ? '#2f2b36' : Math.abs(p[1] + .3) < .035 ? '#f2ead8' : '#e2622e'), gloss: .15 })), [q[0], q[1] - .02, q[2] + .09], s * .25, 1.02, -.1, s * .1)
  }
})
part('owl', () => {
  const fur = linear('#8a6242'), pale = linear('#e8d3ae'), dark = linear('#5a3c2a')
  const body = melt(.07, egg([0, .3, 0], [.25, .31, .22]), egg([0, .62, .02], [.25, .2, .21])), ears = melt(.03, limb([[-.15, .74, .02, .07], [-.21, .88, .03, .015]]), limb([[.15, .74, .02, .07], [.21, .88, .03, .015]])), wings = melt(.02, egg([-.235, .33, -.02], [.07, .25, .16]), egg([.235, .33, -.02], [.07, .25, .16])), feet = melt(.02, ...[-.1, .1].flatMap((x) => [-.05, 0, .05].map((d) => limb([[x + d * .6, .03, .1, .03], [x + d, .01, .22, .024]])))), face = melt(.03, egg([-.1, .63, .2], [.115, .125, .05]), egg([.1, .63, .2], [.115, .125, .05]))
  const all = (p) => Math.min(melt(.04, body, ears)(p), wings(p), feet(p), face(p))
  const m = skin(all, [-.36, -.04, -.28, .36, .94, .32], fast ? .05 : .038, (p) => ({ c: feet(p) < .012 ? linear('#d99a3c') : face(p) < .012 ? pale : wings(p) < .012 ? (Math.sin(p[1] * 42) > .2 ? dark : fur) : p[2] > .12 && p[1] < .5 ? (Math.sin(p[1] * 40) * Math.sin(p[0] * 40 + 1.6) > .25 ? fur : pale) : p[1] > .78 ? dark : fur, gloss: .3 }))
  for (const s of [-1, 1]) { m.place(ball(.066, 8, clay('#f2b632', .8), .6), [s * .098, .64, .238], 0, 1, Math.PI / 2); m.place(ball(.04, 7, { c: linear('#17131a'), gloss: 1 }), [s * .09, .645, .262]) }
  m.place(tube([[0, .6, .24], [0, .55, .29], [0, .5, .28]], (t) => .034 * (1 - t * .8), 6, clay('#d98a2c', .6)), [0, 0, 0])
  put(m, [POST + .02, BAR + .25, .02], -.28, .98)
})
part('hedgehog', () => {
  const skinOf = melt(.06, egg([0, .17, 0], [.3, .19, .22]), limb([[.2, .15, 0, .12], [.4, .1, 0, .035]])), m = skin(skinOf, [-.36, -.02, -.28, .5, .42, .28], .045, (p) => ({ c: linear(p[0] > .17 ? '#d9b083' : '#6a4a35'), gloss: .3 }))
  for (let i = 0; i < 90; i++) { const a = rand() * TAU, b = Math.acos(rand() * .95), d = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; if (d[0] > .72) continue; const p = [d[0] * .29, .17 + d[1] * .18, d[2] * .21], e = add(add(p, d, .1), [-.06, .01, 0]); m.add(tube([p, e], (t) => .017 * (1 - t * .9), 3, (t) => ({ c: mixed(linear('#4a3328'), linear('#d8bd94'), t), gloss: .4 }), false)) }
  m.place(ball(.035, 6, { c: linear('#1d171b'), gloss: 1 }), [.45, .105, 0]); for (const s of [-1, 1]) m.place(ball(.024, 5, { c: linear('#1d171b'), gloss: 1 }), [.33, .19, s * .075])
  put(m, [-2.55, 0, .86], -.55, .85)
})

/* ---------- The village ground behind the net ---------- */
part('rail and people', () => {
  for (let x = -16; x <= 16; x += 2) put(block(.16, 1.06, .16, .03, clay('#e6dfd0', .4), [1, 2, 1], false, { light: true }), [x + .6, .5, -7.6])
  things.add(tube(Array.from({ length: 14 }, (_, i) => [-16 + i * 32 / 13, 1.03 + .03 * noise(i * .7, 1), -7.6]), .09, 6, clay('#efe8d8', .45)))
  // Old boards under the rail, painted long ago.
  for (let x = -15.4, i = 0; x < 15.5; x += 2, i++) for (let k = 0; k < 2; k++) put(block(1.84, .36, .07, .02, (p) => ({ c: dim(mixed(wood('#8d7358', 0, i * 2 + k)(p).c, linear(['#6d5f7c', '#5f7480', '#7c6a62'][(i + k) % 3]), .55), .8), gloss: .2 }), [2, 1, 1], false, { light: true, skip: ['-z', '-y'] }), [x + 1 - .4, .24 + k * .39, -7.66])
  const coats = ['#b5533c', '#d8a13c', '#3f6f86', '#8a4a66', '#5c7a4c'], caps = ['#e8dcc4', '#7c3f34', '#d8a13c', '#3b4a63', '#b5533c'], skins = ['#d9a27c', '#8a5a3e', '#eabf9c', '#b67a55', '#e0ad88']
  ;[[-7.7, 0, 1.02], [-6.75, 1, .84], [-5.75, 2, 1.06], [6.1, 3, 1], [7.2, 4, .86]].forEach(([x, i, s]) => {
    const m = new Mesh(); m.add(turned([[.37, .3], [.37, .6], [.33, .95], [.2, 1.2], [0, 1.24]], 12, clay(coats[i], .2), .03)); m.place(ball(.235, 7, clay(skins[i], .4)), [0, 1.42, .02])
    m.add(turned([[.245, 1.47], [.262, 1.53], [.24, 1.64], [.13, 1.74], [0, 1.76]], 12, clay(caps[i], .15))); m.place(ball(.07, 5, clay('#f2ead8', .1)), [0, 1.79, 0])
    m.add(tube(Array.from({ length: 11 }, (_, k) => [Math.cos(k / 10 * TAU) * .2, 1.2 + .02 * Math.sin(k), Math.sin(k / 10 * TAU) * .2]), .08, 6, clay(caps[(i + 2) % 5], .12), false))
    for (const a of [-1, 1]) { m.add(tube([[a * .3, 1.05, 0], [a * .42, .84, .22], [a * .2, 1.02, .42]], .095, 6, clay(coats[i], .2))); m.place(ball(.085, 5, clay(skins[i])), [a * .15, 1.0, .46]); m.place(ball(.03, 5, { c: linear('#1d171b'), gloss: 1 }), [a * .08, 1.45, .235]) }
    m.place(ball(.045, 5, clay(skins[i])), [0, 1.4, .26]); put(m, [x, 0, -8.05], .25 * Math.sign(-x), s)
  })
})
part('hedge', () => {
  const lump = (x, v) => 1 + .2 * Math.abs(noise(x * 2.3, v * 3, 2)) + .1 * noise(x * 4.1, v * 9, 7)
  things.skin(fast ? 110 : 130, 6, (u, v) => { const x = -19 + u * 38, a = v * 1.5, r = lump(x, v); return [x, -.35 + Math.sin(a) * 2.05 * r, -8.9 - (1 - Math.cos(a)) * .5 + .25 * (r - 1.1) * 3] }, { flip: true, look: (_u, _v, p) => ({ c: mixed(linear('#1d3f3c'), linear('#4a7a4c'), smooth(-.35, .6, noise(p[0] * 3.1, p[1] * 3.1, 3) + (p[1] - 1) * .35)), gloss: .3 }), uv: (u, v) => [u * 38, v * 3] })
  // Poplars: one leaf of clay pressed over the other.
  const tree = (x, z, tall, w) => things.skin(13, 11, (u, v) => { const a = u * TAU, t = Math.min(Math.max(v, 0), 1), r = w * Math.sin(Math.PI * Math.min(t * .96 + .04, 1) ** .72) ** .8 * (1 + .17 * noise(Math.cos(a) * 1.6 + x, t * 7, Math.sin(a) * 1.6)); return [x + Math.cos(a) * r, .3 + t * tall, z + Math.sin(a) * r] }, { look: (_u, _v, p) => ({ c: mixed(linear('#1c3a40'), linear('#3f6b55'), smooth(-.3, .7, noise(p[0] * 2.4, p[1] * 1.6, z) + (p[1] / tall - .5) * .5)), gloss: .28 }), uv: (u, v) => [u * 5, v * tall] })
  for (const [x, z, t, w] of [[-12.6, -10.8, 5.6, .9], [-11, -11.4, 6.6, 1], [-9.3, -10.9, 4.9, .8], [9.5, -11, 5.9, .92], [11, -11.5, 4.9, .84], [12.7, -11, 6.4, 1], [-14.6, -11, 6, 1], [15, -11.3, 5.8, .95]]) tree(x, z, t, w)
  // Far hills.
  for (const [Z, h, c, seed] of [[-12.6, 2.5, '#5b5f86', 3], [-11.9, 1.95, '#3f5a6b', 8]]) far.skin(54, 3, (u, v) => { const x = -21 + u * 42, y = h + .75 * noise(x * .22, seed) + .25 * noise(x * .7, seed + 4); return [x, y * (v < .9 ? v * 1.06 : 1), Z - .5 * v * v] }, { flip: true, look: (_u, v) => ({ c: dim(linear(c), .85 + .25 * v), gloss: 0, sun: .3 }), uv: (u, v) => [u * 20, v * 2] })
})
const LAMPS = [[-7.15, 5.15, -9.9], [7.5, 5.4, -10.1]]
/** Something that shines: it always gets the full key light. */
const shining = (m) => { for (let k = 0; k < m.nor.length; k += 3) { m.nor[k] = K[0]; m.nor[k + 1] = K[1]; m.nor[k + 2] = K[2] } return m }
part('masts', () => LAMPS.forEach(([x, y, z]) => {
  things.add(tube([[x, 0, z], [x, y * .5, z], [x, y + .5, z]], (t) => .11 - .04 * t, 8, steel('#8d97a6'))); for (const h of [-.25, .28]) things.add(tube([[x - .72, y + h, z + .08], [x + .72, y + h, z + .08]], .04, 6, steel('#8d97a6')))
  for (const i of [-1, 0, 1]) for (const h of [-.25, .28]) { put(turned([[.17, 0], [.235, .2], [.235, .24], [.2, .24]], 12, steel('#6f7887')), [x + i * .5, y + h, z + .1], 0, 1, Math.PI / 2 + .12); far.add(shining(new Mesh().place(ball(.2, 5, { c: [1, .95, .8], gloss: 0 }, .4), [x + i * .5, y + h, z + .33], 0, 1, Math.PI / 2))) }
}))

/* ---------- Evening sky: bands of clay that were smeared with a thumb ---------- */
part('sky', () => {
  const bands = [[-2, '#f09a62'], [1.9, '#f29a5e'], [2.7, '#dd7a66'], [3.6, '#a65c80'], [4.6, '#6f4f8c'], [5.8, '#46437f'], [7.2, '#2f3568'], [12, '#232a55']].map(([y, c]) => [y, linear(c)])
  const nx = 60, nz = 26, Z = -14
  far.skin(nx, nz, (u, v) => { const x = -22 + u * 44, y = -2 + v * 13; return [x, y, Z + .16 * noise(x * .35, y * 2.6, 5) + .07 * noise(x * .9, y * 6, 8)] }, {
    flip: true, uv: (_u, _v, p) => [p[0] * .35, p[1] * .9], look: (_u, _v, p) => {
      const y = p[1] + .42 * noise(p[0] * .28, p[1] * .9, 3) + .2 * noise(p[0] * .7, p[1] * 2, 9); let i = 0; while (i < bands.length - 2 && bands[i + 1][0] < y) i++
      const t = Math.min(Math.max((y - bands[i][0]) / (bands[i + 1][0] - bands[i][0]), 0), 1); let glow = 0, c = mixed(bands[i][1], bands[i + 1][1], smooth(.15, .85, t))
      // A glow around each lamp, as the camera sees it.
      for (const [lx, ly, lz] of LAMPS) { const k = (52 - Z) / (52 - lz), d = Math.hypot(p[0] - lx * k, p[1] - ly + (lz - Z) * .15); const g = .62 * Math.exp(-((d / 1.05) ** 2)) + .2 * Math.exp(-((d / 2.4) ** 2)); glow = Math.max(glow, g); c = mixed(c, [1, .74, .42], Math.min(g * 1.1, 1)) }
      return { c, gloss: 0, sun: .26 + .6 * glow }
    },
  })
  // Long flat clouds, lit from below by the sun that has gone.
  for (const [x, y, w, h] of [[-3.4, 5.3, 2.7, .2], [-1.4, 5.62, 1.8, .15], [2.6, 4.75, 2.3, .17], [4.4, 5.05, 1.5, .13], [-9.5, 6.5, 2.6, .2], [10.5, 6.2, 2.9, .22], [-6, 3.6, 1.9, .12], [.4, 3.55, 2.2, .1], [8.2, 3.7, 2, .12]])
    far.skin(20, 5, (u, v) => { const a = u * TAU, b = (v - .5) * Math.PI, r = 1 + .14 * Math.sin(a * 3 + x) + .1 * Math.sin(a * 5 + y); return [x + Math.cos(a) * Math.cos(b) * w * r, y + Math.sin(a) * Math.cos(b) * h * r * (Math.sin(a) > 0 ? 1.5 : .8), Z + .35 + Math.sin(b) * .22] }, { flip: true, look: (_u, _v, p) => ({ c: mixed(linear('#f5a070'), linear('#6a4f88'), smooth(-h * .7, h * 1.1, p[1] - y)), gloss: 0, sun: .26 }), uv: (_u, _v, p) => [p[0] * .5, p[1]] })
})

/* ---------- Made by hand: nothing is quite straight ---------- */
for (let i = 0; i < things.pos.length; i += 3) { const [x, y, z] = [things.pos[i], things.pos[i + 1], things.pos[i + 2]], k = Math.abs(x) < 3.6 && z > -.5 && z < .5 ? .25 : 1; things.pos[i] += noise(x * 1.1, y * 1.1, z * 1.3 + 1) * .03 * k; things.pos[i + 1] += noise(x * 1.1, y * 1.1, z * 1.3 + 40) * .02 * k }

/* ---------- Light ---------- */
/** The floodlight is aimed at the goal. Away from it, evening wins. */
const pool = (x, y, z) => .2 + .8 * Math.exp(-((Math.max(Math.abs(x) - 4.6, 0) / 3.4) ** 2) - (Math.max(-z - 2.4, 0) / 4.2) ** 2)
const o = { key, wide: .02, suns: fast ? 10 : 28, skies: fast ? 20 : 64, far: 2.2 }, all = new Mesh().add(things).add(ground)
{ const { sun, sky } = await bake(all, things.pos, things.nor, { ...o, lift: .012 }); for (let i = 0; i < things.points; i++) { things.surf[i * 4] *= .12 + .88 * sky[i]; things.surf[i * 4 + 1] = sun[i] * pool(things.pos[i * 3], 0, things.pos[i * 3 + 2]) } }
{
  const W = fast ? 1024 : 2048, H = Math.round(W * field[3] / field[2]), w = W >> 1, h = H >> 1, points = [], normals = []
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { points.push(field[0] + (i + .5) / w * field[2], .05, field[1] + (j + .5) / h * field[3]); normals.push(0, 1, 0) }
  const { sun, sky } = await bake(things, points, normals, o), out = new Uint8Array(W * H * 3)
  const at = (a, u, v) => { const x = Math.min(Math.max(u * w - .5, 0), w - 1.001), y = Math.min(Math.max(v * h - .5, 0), h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - g) + (a[(j + 1) * w + i] * (1 - f) + a[(j + 1) * w + i + 1] * f) * g }, line = (d, wide) => smooth(wide + .02, wide - .02, d)
  // Boots have left their studs in the mud.
  const prints = Array.from({ length: 46 }, () => { const x = (rand() - .5) * 8, z = .1 + rand() * 1.3, a = rand() * TAU; return [x, z, Math.cos(a), Math.sin(a)] }), studs = [[-.13, -.05], [-.13, .05], [.03, -.06], [.03, .06], [.13, -.05], [.13, .05]]
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + .5) / W, v = (j + .5) / H, x = field[0] + u * field[2], z = field[1] + v * field[3], k = (j * W + i) * 3, wob = noise(x * 2.5, z * 2.5, 2) * .02, mud = mudAt(x, z)
    const paint = Math.max(line(Math.abs(z + wob), .07) * (Math.abs(x) > 3.6 ? 1 : .5), line(Math.abs(Math.abs(x) - 5.95 + wob), .06) * (z > 0 ? 1 : 0)) * smooth(-.7, .1, noise(x * 12, z * 12, 6) + noise(x * 4, z * 4, 3) * .6 + .25) * (1 - .8 * mud)
    let dirt = .3 * smooth(.1, .5, fbm(x * 2, z * 2, 11, 4)) + .28 * smooth(.25, .6, noise(x * 11, z * 11, 21))
    if (z > -.1 && z < 1.6) for (const [px, pz, c, s] of prints) { const dx = x - px, dz = z - pz; if (Math.abs(dx) > .25 || Math.abs(dz) > .25) continue; const a = dx * c + dz * s, b = dz * c - dx * s; for (const [sa, sb] of studs) dirt = Math.max(dirt, .75 * smooth(.034, .016, Math.hypot(a - sa, b - sb)) * mud) }
    out[k] = Math.round(at(sun, u, v) * pool(x, 0, z) * 255); out[k + 1] = Math.round(at(sky, u, v) * 255); out[k + 2] = Math.round(Math.min(Math.max(.5 + paint * .5 - dirt * .5 * (1 - paint), 0), 1) * 255)
  }
  webp(fileURLToPath(new URL('../public/textures/four.webp', import.meta.url)), out, W, H, ['-q', '84', '-sharp_yuv', '-m', '6'])
}
for (const [n, m] of Object.entries(count)) console.log(' ', n, m)
things.add(far); save(fileURLToPath(new URL('../public/models/four.bin', import.meta.url)), [ground, things])
