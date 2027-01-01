/**
 * The rooftop court for nine men's morris in the evening: painted lines, a low brick wall, decks for who waits, washing on a
 * line, string lights, and the city below.
 * Writes public/models/morris.bin (1: court, 2: roof and city, 3: washing and cloths in kit colours, 4: cars, BLOCK long) and
 * public/textures/morris.webp (red: sun, green: sky, blue: paint above the middle, dirt below it).
 * In 3 red says which colour of the kit, green which side (0 left, 1 right), 60 apart, and blue how bright. Run: node art/morris.mjs [fast]
 */
import { fileURLToPath } from 'node:url'
import { BLOCK, point, ROOF } from '../src/scene/grounds/morris/layout.ts'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { webp } from './lib/image.mjs'
import { fbm, smooth } from './lib/noise.mjs'
import { add, ball, block, bottle, clay, crate, dim, egg, limb, linear, melt, Mesh, mixed, noise, random, skin, soccerBall, steel, TAU, tube, turned, unit, weeds, wood } from './lib/things.mjs'

const { key, field, half, step, deck, deckZ, deckD, street } = ROOF, fast = process.argv.includes('fast'), rand = random(33), court = new Mesh(), roof = new Mesh(), cloth = new Mesh(), cars = new Mesh(), glow = new Mesh(), count = {}
const note = (n) => { count[n] = [court, roof, cloth, cars, glow].reduce((a, m) => a + m.triangles, 0) }, K = unit(key)
const kit = (side, what, k = 1, gloss = .2) => ({ c: [(what * 60 / 255) ** 2, (side * 60 / 255) ** 2, (k * .5) ** 2], gloss })
/** Lamps and lit windows: they always look toward the sun, so the one light makes them bright. */
const lamp = (m) => { for (let i = 0; i < m.nor.length; i += 3) { m.nor[i] = K[0]; m.nor[i + 1] = K[1]; m.nor[i + 2] = K[2] } glow.add(m) }
const put = (m, x, y, z, yaw = 0, s = 1, pitch = 0, roll = 0) => roof.place(m, [x, y, z], yaw, s, pitch, roll)

/* ---------- The court ---------- */
const edge = (u) => { const a = ((u % 1) + 1) % 1 * 4, i = Math.floor(a), t = (a - i) * 2 - 1, r = .5, k = (v) => Math.sign(v) * Math.min(Math.abs(v), 1); let p = [[t, -1], [1, t], [-t, 1], [-1, -t]][i].map(k); const c = Math.hypot(Math.max(Math.abs(p[0]) - (1 - r / half), 0), Math.max(Math.abs(p[1]) - (1 - r / half), 0)) * half; if (c > r) { const q = p.map((v) => Math.sign(v) * (1 - r / half)), d = p.map((v, j) => v - q[j]), l = Math.hypot(...d) * half; p = q.map((v, j) => v + d[j] * r / l) } return p.map((v) => v * half) }
const DEEPBLUE = linear('#463348'), PLUM = linear('#24505a')
court.skin(96, 14, (u, v) => { const [x, z] = edge(u); return [x * v, -.03 + .01 * noise(x * v * 1.4, z * v * 1.4, 3), z * v] }, { flip: true, look: (_u, _v, p) => { const d = Math.max(Math.abs(p[0]), Math.abs(p[2])); return { c: dim(mixed(DEEPBLUE, PLUM, smooth(step * 1.02, step * .98, d)), 1 + .2 * fbm(p[0] * .7, p[2] * .7, 5, 3)), gloss: .3 } }, uv: (_u, _v, p) => [p[0] * 1.1, p[2] * 1.1] })
// A raised pad on every point: a wide cream ring around a warm middle.
const pad = (x, z) => { const line = [[.5, -.045], [.485, -.006], [.46, .002], [.4, .002], [.385, -.008], [.2, -.004], [0, -.004]], nv = line.length - 1; roof.skin(fast ? 24 : 30, nv, (u, v) => { const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, q = (line[i][0] + (line[i + 1][0] - line[i][0]) * f) * (1 + .012 * Math.sin(u * TAU * 3 + x * 5)); return [x + Math.cos(u * TAU) * q, line[i][1] + (line[i + 1][1] - line[i][1]) * f, z + Math.sin(u * TAU) * q] }, { seams: true, look: (_u, v) => (v * nv < 4 ? { c: linear('#e6d3ae'), gloss: .45 } : { c: linear('#74382f'), gloss: .35 }) }) }
for (let i = 0; i < 24; i++) pad(...point(i))
note('court')
/* ---------- Roof: a low wall of bricks with a coping ---------- */
const BRICK = ['#a4553b', '#b5654a', '#8f4934', '#ad5c3c'], W = .2, H = .17
const wall = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / .46), yaw = -Math.atan2(z1 - z0, x1 - x0); for (let r = 0; r < 1; r++) for (let i = 0; i < n; i++) { const t = (i + .5) / n; put(block(l / n - .02, .2, W, .03, clay(BRICK[Math.floor(rand() * 4)], .3), [1, 1, 1], false, { light: true, skip: ['-y'] }), x0 + (x1 - x0) * t, -.03 + r * .2, z0 + (z1 - z0) * t, yaw + (rand() - .5) * .03) } for (let i = 0, k = Math.round(l / 1.1); i < k; i++) { const t = (i + .5) / k; put(block(l / k - .015, .08, W + .1, .03, clay('#d9c3a0', .4), [3, 1, 1], false, { light: true, skip: ['-y'] }), x0 + (x1 - x0) * t, H - .05 + .04, z0 + (z1 - z0) * t, yaw) } }
const E = half + .1, gate = [deckZ - .95, deckZ + .95]
wall(-E, -E, E, -E); wall(-E, E, E, E); for (const s of [-1, 1]) { wall(s * E, -E, s * E, gate[0]); wall(s * E, gate[1], s * E, E) }
for (const x of [-E, E]) for (const z of [-E, E]) { put(block(.4, .42, .4, .06, clay('#9c5138', .3), [1, 1, 1], false, { light: true, skip: ['-y'] }), x, .06, z); put(block(.48, .09, .48, .035, clay('#d9c3a0', .4), [1, 1, 1], false, { light: true }), x, .3, z) }
// The house under the court: floors with windows on the near side.
const house = clay('#8e5a4c', .3); roof.place(block(E * 2 + .1, 6.5, E * 2 + .1, .06, house, [8, 6, 8], false, { light: true, skip: ['-y', '+y'] }), [0, -3.36, 0])
for (let i = 0; i < 7; i++) lamp(new Mesh().place(pane(.42, .6, ['#ffd27a', '#ffb54a', '#ffe2a0'][i % 3]), [-3.5 + i * 1.17, -1.1, E + .07]))
/* ---------- Decks beside the court ---------- */
for (const s of [-1, 1]) {
  const [a, b] = deck, n = 11, d = deckD * 2 / n
  for (let i = 0; i < n; i++) put(block(b - a, .07, d - .03, .018, wood(['#9a6a45', '#86583a', '#a7774f'][i % 3], 0, i + s), [4, 1, 1], false, { light: true, skip: ['-y'] }), s * (a + b) / 2, -.055 + .006 * (rand() - .5), deckZ - deckD + (i + .5) * d, (rand() - .5) * .01)
  // A gangway, posts that carry it, and a rail of rope outside.
  for (const z of gate.map((v) => v - Math.sign(v - deckZ) * .1)) put(block(.62, .06, .1, .02, wood('#7c5136', 0, z), [1, 1, 1], false, { light: true }), s * (a - .12), -.06, z)
  for (let i = 0; i < 4; i++) put(block(.14, .06, 1.7, .02, wood('#a7774f', 2, i), [1, 1, 3], false, { light: true, skip: ['-y'] }), s * (a - .36 + i * .145), -.05, deckZ)
  for (const z of [deckZ - deckD + .1, deckZ, deckZ + deckD - .1]) { roof.add(tube([[s * (b - .05), -3.5, z], [s * (b - .05), .5, z]], .05, 7, wood('#7c5136', 1, z))); put(ball(.07, 4, clay('#e6b04a', .6)), s * (b - .05), .54, z) }
  const rope = (z0, z1) => roof.add(tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [s * (b - .05), .42 - .1 * Math.sin(Math.PI * t), z0 + (z1 - z0) * t] }), .022, 5, clay('#e9dcc0', .3), false)); rope(deckZ - deckD + .1, deckZ); rope(deckZ, deckZ + deckD - .1)
  // The mat in kit colours under who waits.
  const w = b - a - .22, l = deckD * 2 - .2, side = s < 0 ? 0 : 1
  cloth.skin(0, 0, (u, v) => { const x = s * (a + .1 + u * w), z = deckZ + (v - .5) * l; return [x, -.008 + .006 * noise(x * 3, z * 3, 8) - .02 * (u <= 0 || u >= 1 || v <= 0 || v >= 1 ? 1 : 0), z] }, { flip: s < 0, seams: true, us: [0, .04, .09, .14, .32, .5, .68, .86, .91, .96, 1], vs: [0, .012, .035, .055, ...Array.from({ length: 15 }, (_, i) => .1 + i * .057), .945, .965, .988, 1], look: (u, v) => { const e = Math.min(u * w, (1 - u) * w, v * l, (1 - v) * l); return kit(side, e < .07 ? 0 : e < .15 ? 3 : e < .24 ? 1 : 0, 1) } })
}
note('roof')
/* ---------- Washing on a line at the far wall, and string lights ---------- */
const poles = [[-E, -E], [E, -E]], top = 1.25
for (const [x, z] of poles) roof.add(tube([[x, .3, z], [x, top + .1, z]], .045, 7, steel('#8d96a3')))
{
  const sag = (t) => top - .22 * Math.sin(Math.PI * t), line = Array.from({ length: 25 }, (_, i) => [-E + 2 * E * i / 24, sag(i / 24), -E]); roof.add(tube(line, .012, 4, clay('#e9dcc0'), false))
  /** A shirt that hangs upside down by its hem, as washing does. */
  const shirt = (x, side, s = 1) => { const y = sag((x + E) / 2 / E), at = (u, v) => { const k = (u - .5) * 2, wide = .25 + (v > .62 ? .17 * smooth(.62, .74, v) : 0), low = v > .62 ? .05 * Math.abs(k) : 0; return [x + k * wide * s, y - v * .62 * s + low * s, -E + .05 + .035 * Math.sin(k * 5 + v * 4 + x) * v] }; for (const flip of [false, true]) cloth.skin(10, 9, at, { flip, seams: true, look: (u, v) => kit(side, v > .94 && Math.abs(u - .5) < .2 ? 3 : Math.abs(u - .5) > .42 ? 2 : Math.floor(u * 10 / 2) % 2 ? 1 : 0, 1) }); for (const k of [-.2, .2]) put(block(.03, .09, .04, .01, clay('#e6b04a', .5), [1, 1, 1], false, { light: true }), x + k * s, y + .01, -E + .04) }
  for (const [x, side] of [[-2.9, 0], [-1.9, 0], [-.9, 0], [.9, 1], [1.9, 1], [2.9, 1]]) shirt(x, side)
  for (const x of [-.25, .25]) { const y = sag((x + E) / 2 / E); roof.add(tube([[x, y, -E + .02], [x, y - .3, -E + .05], [x + .12, y - .38, -E + .06]], .05, 6, (t) => clay(t < .3 ? '#f0e7d2' : '#d9452f', .3))) }
}
for (const s of [-1, 1]) { const B = [s * (deck[1] - .05), 1.1, deckZ - deckD + .1], C = [B[0], 1.1, deckZ + deckD - .1]; for (const q of [B, C]) roof.add(tube([[q[0], .5, q[2]], [q[0], 1.15, q[2]]], .04, 6, wood('#7c5136', 1))); for (const [A, B, n] of [[[s * E, top + .05, -E], [s * (deck[1] - .05), 1.1, deckZ - deckD + .1], 5], [[s * (deck[1] - .05), 1.1, deckZ - deckD + .1], [s * (deck[1] - .05), 1.1, deckZ + deckD - .1], 8]]) { const at = (t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - .25 * Math.sin(Math.PI * t), A[2] + (B[2] - A[2]) * t]; roof.add(tube(Array.from({ length: 13 }, (_, i) => at(i / 12)), .012, 4, clay('#3a3440'), false)); for (let i = 1; i < n; i++) { const p = at(i / n); lamp(new Mesh().place(ball(.065, 4, { c: linear('#ffe7a8'), gloss: 1 }), [p[0], p[1] - .07, p[2]])) } } }
/* ---------- What lives on the roof. The middle of the court is free, so a pigeon family sits there ---------- */
const bird = (coat, tint) => { const body = melt(.03, egg([0, .1, 0], [.06, .055, .09]), egg([0, .155, -.075], [.043, .042, .045])), tail = limb([[0, .1, .07, .022], [0, .12, .2, .01]]), beak = limb([[0, .152, -.11, .014], [0, .148, -.145, .003]]), all = (p) => Math.min(body(p), tail(p), beak(p)); return skin(all, [-.09, 0, -.17, .09, .22, .23], .023, (p) => ({ c: linear(beak(p) < .004 ? '#e59a3a' : p[2] > .06 || p[1] > .17 ? tint : p[1] < .09 ? '#f2eee2' : coat), gloss: .45 })) }
put(turned([[.3, -.03], [.3, .03], [.27, .05], [.24, .035], [0, .035]], 18, clay('#c9a46a', .35), .03), 0, 0, 0); for (let i = 0; i < 9; i++) roof.add(tube([[Math.cos(i * .7) * .25, .05, Math.sin(i * .7) * .25], [Math.cos(i * .7 + .9) * .27, .075, Math.sin(i * .7 + .9) * .27]], .018, 4, clay(i % 2 ? '#a9844e' : '#d8b67c', .3)))
put(bird('#8b9199', '#3c4148'), .05, .03, .02, 2.5, 1.35); put(bird('#d9cdb8', '#a5683f'), -.12, .03, -.1, 1.3, .8)
const plant = (x, y, z, s = 1) => { put(turned([[0, 0], [.13, 0], [.17, .24], [.19, .24], [.19, .29], [.15, .29], [.14, .25], [0, .25]], 12, clay('#c8623c', .4)), x, y, z, 0, s); put(weeds(rand, 13, .55, ['#5d8a45', '#84a854', '#456f3c']), x, y + .22 * s, z, 0, s) }
plant(-E, .34, E, .8); plant(E, .34, E, .8)
note('washing')

/* ---------- The city ---------- */
function pane(w, h, hex) { const m = new Mesh(), look = { c: linear(hex), gloss: .2 }, a = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => m.point([x, y, 0], [0, 0, 1], look)); m.idx.push(a[0], a[1], a[2], a[0], a[2], a[3]); return m }
const TOWN = ['#6d4f6e', '#835a63', '#5b5279', '#94665a', '#4f5f7d', '#7a6a86'], LIT = ['#ffcf74', '#ffb24a', '#ffe3a6', '#ffc060'], q = random(12)
const city = (x, z, w, d, h) => {
  const tall = h - street, tint = linear(TOWN[Math.floor(q() * 6)]), mid = [x, street + tall / 2, z]
  roof.place(block(w, tall, d, .05, (p) => ({ c: dim(tint, .75 + .5 * (p[1] / tall + .5)), gloss: .3 }), [2, 3, 2], false, { light: true, skip: ['-y', '-z'] }), mid, (q() - .5) * .05)
  // A rim and something on the roof.
  for (const [a, b, c, e] of [[0, d / 2, w, .1], [0, -d / 2, w, .1], [w / 2, 0, .1, d], [-w / 2, 0, .1, d]]) put(block(c, .14, e, .02, { c: dim(tint, 1.35), gloss: .3 }, [1, 1, 1], false, { light: true, skip: ['-y'] }), x + a, h + .05, z + b)
  const kind = Math.floor(q() * 5)
  if (kind === 0) { put(turned([[0, .35], [.3, .35], [.33, .8], [.05, 1.02], [0, 1.03]], 12, clay('#8a5a3c', .45)), x, h, z); for (const a of [0, 1, 2, 3]) roof.add(tube([[x + .24 * Math.cos(a * 1.57 + .7), h, z + .24 * Math.sin(a * 1.57 + .7)], [x + .2 * Math.cos(a * 1.57 + .7), h + .4, z + .2 * Math.sin(a * 1.57 + .7)]], .025, 4, steel('#50505c'), false)) }
  else if (kind === 1) { put(block(w * .6, .1, d * .5, .03, clay('#3f6f4a', .3), [1, 1, 1], false, { light: true, skip: ['-y'] }), x, h + .05, z); for (let i = 0; i < 3; i++) put(ball(.16, 4, clay(['#5d8a45', '#7ba04e'][i % 2], .3)), x + (i - 1) * w * .18, h + .18, z + (q() - .5) * .2) }
  else if (kind === 2) lamp(new Mesh().place(flat(w * .24, d * .18, '#2c7f8c'), [x, h + .06, z]))
  else if (kind === 3) { put(block(.5, .3, .4, .04, clay('#a8a4b4', .4), [1, 1, 1], false, { light: true, skip: ['-y'] }), x - w * .15, h + .14, z); put(turned([[0, 0], [.14, 0], [.14, .03], [0, .03]], 10, clay('#3b3844')), x - w * .15, h + .29, z) }
  else { roof.add(tube([[x, h, z], [x, h + 1.1, z]], .025, 4, steel('#50505c'), false)); lamp(new Mesh().place(ball(.05, 3, { c: linear('#ff5a3c') }), [x, h + 1.12, z])) }
  const n = Math.max(1, Math.floor(w / .5)); for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) if (q() < .55) lamp(new Mesh().place(pane(.22, .3, LIT[Math.floor(q() * 4)]), [x + (i - (n - 1) / 2) * .46, h - .45 - r * .6, z + d / 2 + .03]))
}
function flat(w, d, hex) { const m = new Mesh(), look = { c: linear(hex), gloss: .9 }, a = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => m.point([x, 0, z], [0, 1, 0], look)); m.idx.push(a[0], a[2], a[1], a[0], a[3], a[2]); return m }
// Left and right: lower roofs in two rows, seen between the decks and the edge. The far side stays open for the street.
for (const s of [-1, 1]) for (const [x, w, h, z, d] of [[5.9, 2.1, -2.7, .95, 2.1], [6.0, 2.2, -3.5, 3.3, 1.9], [8.5, 2.1, -1.6, 2.5, 2.0], [8.3, 1.8, -2.4, -.3, 2.0], [8.6, 2.1, -1.4, -2.7, 1.9], [6.2, 2.0, -3.3, -4.6, 1.4], [8.7, 2.2, -3.0, -5.2, 1.3], [11.1, 2.2, -3.2, -5.0, 1.5], [10.9, 1.9, -2.7, 1.0, 2.4], [10.9, 2.0, -2.2, -2.2, 2.4], [10.7, 2.0, -1.2, 4.2, 2.1], [6.2, 2.2, -3.6, 5.6, 1.6], [8.7, 2.0, -2.8, 5.3, 1.9]]) city(s * x + (q() - .5) * .2, z, w, d, h + (q() - .5) * .5)
for (const [x, w, h] of [[-3, 2.4, -4.2], [0, 2.2, -4.8], [3, 2.4, -3.9]]) city(x, 6.9, w, 1.6, h)
roof.place(block(30, .2, 30, .05, clay('#39304a', .3), [6, 1, 6], false, { light: true, skip: ['-y'] }), [0, street - .1, 0])
note('city')
/* ---------- Cars on the street at the far side and lights in front of them ---------- */
for (const [x, lane, hex] of [[1, 0, '#d9452f'], [4.2, 1, '#e6b04a'], [7.5, 0, '#4f8fb0'], [10.2, 0, '#f0e7d2'], [14, 1, '#d9452f'], [17.3, 0, '#4f8f6a'], [20.1, 1, '#f0e7d2'], [24, 0, '#e6b04a'], [27.4, 1, '#4f8fb0']]) cars.place(car(hex), [x, -3.9, -6.85 - lane * .42], 0, 1.2)
function car(hex) { const m = new Mesh(); m.place(block(.56, .16, .27, .05, clay(hex, .8), [1, 1, 1], false, { light: true, skip: ['-y'] }), [0, .12, 0]); m.place(block(.3, .13, .23, .05, clay('#2e3350', .9), [1, 1, 1], false, { light: true, skip: ['-y'] }), [-.03, .24, 0]); for (const s of [-1, 1]) { const g = new Mesh().place(ball(.04, 3, { c: linear('#fff0bd') }), [.28, .13, s * .09]).place(ball(.035, 3, { c: linear('#ff4a30') }), [-.28, .13, s * .09]); for (let i = 0; i < g.nor.length; i += 3) { g.nor[i] = K[0]; g.nor[i + 1] = K[1]; g.nor[i + 2] = K[2] } m.add(g) } return m }
// The bridge that carries the street.
roof.place(block(30, .16, 1.3, .03, clay('#3d3a50', .3), [20, 1, 1], false, { light: true, skip: ['-y'] }), [0, -3.98, -7.06]); for (let i = 0; i < 34; i++) put(block(.35, .02, .04, .005, clay('#e8c66a', .3), [1, 1, 1], false, { light: true, skip: ['-y'] }), -14 + i * .85, -3.89, -7.06)
for (let i = 0; i < 12; i++) { const x = -14.3 + i * 2.6; roof.add(tube([[x, -3.9, -6.5], [x, -3.1, -6.5], [x + .14, -3.02, -6.6]], .025, 5, steel('#50505c'), false)); lamp(new Mesh().place(ball(.075, 4, { c: linear('#ffe7a8') }), [x + .16, -3.06, -6.62])) }
for (let i = 0; i < 10; i++) put(ball(.3, 5, clay(['#4f7a48', '#6b8f4c'][i % 2], .3), .9), -13 + i * 2.9, -3.3, -7.95)
note('cars')

/* ---------- Light ---------- */
const all = new Mesh().add(roof).add(court).add(cloth), o = { key, wide: .035, suns: fast ? 12 : 32, skies: fast ? 20 : 64, far: 3.5 }
for (const m of [roof, cloth]) { const { sun, sky } = await bake(all, m.pos, m.nor, { ...o, lift: .012 }); for (let i = 0; i < m.points; i++) { const y = m.pos[i * 3 + 1], deep = .3 + .7 * smooth(-6, -.6, y); m.surf[i * 4] = (m.surf[i * 4] ?? 1) * (.12 + .88 * sky[i]) * deep; m.surf[i * 4 + 1] = sun[i] * (.25 + .75 * smooth(-5, -1, y)) } }
for (let i = 0; i < cars.points; i++) { const lit = Math.abs(cars.nor[i * 3] - K[0]) < 1e-6; cars.surf[i * 4] = lit ? 1 : .55; cars.surf[i * 4 + 1] = lit ? 1 : .3 }
{
  const WIDE = fast ? 1024 : 1792, T = Math.round(WIDE * field[3] / field[2]), w = WIDE >> 1, h = T >> 1, points = [], normals = []
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { points.push(field[0] + (i + .5) / w * field[2], .02, field[1] + (j + .5) / h * field[3]); normals.push(0, 1, 0) }
  const { sun, sky } = await bake(new Mesh().add(roof).add(cloth), points, normals, o), out = new Uint8Array(WIDE * T * 3)
  const at = (a, u, v) => { const x = Math.min(Math.max(u * w - .5, 0), w - 1.001), y = Math.min(Math.max(v * h - .5, 0), h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - g) + (a[(j + 1) * w + i] * (1 - f) + a[(j + 1) * w + i + 1] * f) * g }
  const line = (d, t) => smooth(t + .014, t - .014, Math.abs(d)), R = [3, 2, 1].map((k) => k * step)
  for (let j = 0; j < T; j++) for (let i = 0; i < WIDE; i++) {
    const u = (i + .5) / WIDE, v = (j + .5) / T, x = field[0] + u * field[2], z = field[1] + v * field[3], k = (j * WIDE + i) * 3, wob = noise(x * 2, z * 2, 2) * .012, X = Math.abs(x), Z = Math.abs(z), m = Math.max(X, Z) + wob
    let s = 0; for (const r of R) s = Math.max(s, line(m - r, .062))
    if ((X < .08 + wob || Z < .08 + wob) && m > R[2] && m < R[0]) s = Math.max(s, line(Math.min(X, Z) + wob, .062))
    s *= .62 + .38 * smooth(-.35, .05, fbm(x * 1.6, z * 1.6, 4, 3) + .12)
    const dirt = .34 * smooth(.08, .5, fbm(x * 1.2 + 5, z * 1.2, 11, 4)) + .25 * smooth(half - .35, half, m)
    out[k] = Math.round(at(sun, u, v) * 255); out[k + 1] = Math.round(at(sky, u, v) * 255); out[k + 2] = Math.round(Math.min(Math.max(.5 + s * .5 - dirt * .5 * (1 - s), 0), 1) * 255)
  }
  webp(fileURLToPath(new URL('../public/textures/morris.webp', import.meta.url)), out, WIDE, T, ['-q', '84', '-sharp_yuv', '-m', '6'])
}
roof.add(glow)
let before = 0; for (const [n, t] of Object.entries(count)) { console.log(' ', n, t - before); before = t }
save(fileURLToPath(new URL('../public/models/morris.bin', import.meta.url)), [court, roof, cloth, cars])
