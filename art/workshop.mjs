/**
 * The workshop table for the title and the menus: old planks, a clay cup on a turned foot, tools, lumps of clay, a ball,
 * and late light that falls through a window. Writes public/models/workshop.bin and public/textures/workshop.webp.
 * Run: node art/workshop.mjs [fast]
 */
import { fileURLToPath } from 'node:url'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { webp } from './lib/image.mjs'
import { fbm, smooth } from './lib/noise.mjs'
import { ball, block, brass, clay, dim, egg, limb, linear, melt, Mesh, noise, random, skin, smoothWay, soccerBall, sphere, steel, TAU, tube, turned, wood } from './lib/things.mjs'
import { WORKSHOP } from '../src/scene/workshop-layout.ts'
const { key, field } = WORKSHOP, fast = process.argv.includes('fast'), rand = random(8), table = new Mesh(), things = new Mesh(), veil = new Mesh()
const put = (m, at, yaw = 0, scale = 1, pitch = 0, roll = 0) => things.place(m, at, yaw, scale, pitch, roll)

/* Table: seven long planks. The grain runs along x. */
const planks = ['#7a4f30', '#85583a', '#6e4529', '#80532f', '#754a2c', '#8a5d3b', '#6b4329']
for (let i = 0; i < 9; i++) { const w = 1.16, z = field[1] + .55 + i * w, look = wood(planks[i % 7], 0, i); const b = block(24.4, .3, w - .025, .03, look, [70, 1, 9], false, { light: true, skip: ['-y', '-x', '+x'] }); for (let k = 0; k < b.uv.length; k += 2) { b.uv[k] = b.uv[k] * .12 + i * .31; b.uv[k + 1] *= 1.5 } table.place(b, [-3, -.15 + (rand() - .5) * .014, z]) }

/* The cup: a hand-built bowl with two handles and a soccer ball of clay on top. */
{
  const red = linear('#c9533a'), cream = linear('#ecdcbc'), teal = linear('#2f8a86'), gold = brass('#dca23a'), line = [[0, .34], [.2, .34], [.16, .5], [.15, .62], [.2, .74], [.46, .86], [.72, 1.1], [.86, 1.4], [.9, 1.66], [.94, 1.92], [1.0, 2.06], [1.01, 2.12], [.96, 2.15], [.9, 2.1], [.84, 1.9], [.8, 1.6], [.66, 1.25], [.3, 1.05], [0, 1.02]]
  const cup = new Mesh(), at = (u, v) => { const n = line.length - 1, t = Math.min(Math.max(v, 0), 1) * n, i = Math.min(Math.floor(t), n - 1), f = t - i, a = u * TAU, s = (k, j) => { const p = [line[Math.max(i - 1, 0)][j], line[i][j], line[i + 1][j], line[Math.min(i + 2, n)][j]]; return .5 * (2 * p[1] + (p[2] - p[0]) * k + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * k * k + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * k ** 3) }; const r = Math.max(s(f, 0), 0) * (1 + .012 * Math.sin(a * 2 + 1) + .01 * Math.sin(a * 5 + v * 9)), y = s(f, 1) + .014 * Math.sin(a * 3 + 1) * Math.min(t / 6, 1); return [Math.cos(a) * r, y, Math.sin(a) * r] }
  const vs = Array.from({ length: 55 }, (_, i) => i / 54)
  cup.skin(56, 54, at, { vs, seams: true, look: (_u, v) => { const t = v * 18; return { c: t > 12.2 ? dim(red, .75) : t > 7.1 && t < 8.5 ? cream : t > 8.5 && t < 9 ? teal : t > 6.6 && t < 7.1 ? teal : t > 10 ? cream : red, gloss: .5 } }, uv: (u, v, p) => [u * TAU * .9, p[1] * 1.1] })
  for (const s of [-1, 1]) cup.add(tube(smoothWay([[.8, 1.86], [1.12, 1.98], [1.4, 1.86], [1.46, 1.56], [1.28, 1.26], [.98, 1.1], [.7, 1.12]].map(([x, y]) => [x * s, y, .02])), (t) => .095 + .02 * Math.cos(t * TAU), 12, { c: cream, gloss: .5 }))
  cup.place(turned([[0, 0], [.52, 0], [.54, .05], [.53, .12], [.44, .17], [.4, .22], [.42, .28], [.3, .34], [0, .36]], 32, (_a, k) => ({ c: linear(k > 3 ? '#8a5a34' : '#744826'), gloss: .6 })), [0, 0, 0]); cup.add(tube(Array.from({ length: 33 }, (_, i) => [Math.cos(i / 32 * TAU) * .19, .4, Math.sin(i / 32 * TAU) * .19]), .04, 8, gold, false))
  cup.place(soccerBall(.62, clay('#f0e8d6', .5), clay('#2b2b33', .5), 5), [0, 2.24, 0], .5, 1, .35, .2)
  // A brass plate without words, held by two nails.
  cup.place(block(.5, .2, .03, .012, brass('#e0ad4c'), [3, 1, 1]), [0, .26, .5], 0, 1, -.06); for (const s of [-1, 1]) cup.place(ball(.018, 4, steel()), [s * .2, .27, .525])
  put(cup, [2.35, 0, -.35], .22)
}
/* Tools: a wooden knife, a loop of wire, a roller. */
{
  const knife = skin(melt(.05, limb([[-1, .05, 0, .05], [-.3, .065, 0, .075], [.5, .07, 0, .085], [.95, .05, 0, .07]]), egg([1.1, .05, 0], [.3, .035, .1])), [-1.1, -.02, -.16, 1.45, .2, .16], .035, wood('#c08a4e', 0, 2)); put(knife, [-.75, .0, 2.0], .5)
  const loop = new Mesh().add(tube([[-.9, .07, 0], [0, .075, 0], [.5, .07, 0]], (t) => .065 + .02 * Math.sin(t * 3), 10, wood('#a8632f', 0, 4))).add(tube([[.45, .07, 0], [.66, .07, 0]], .078, 10, brass())).add(tube(Array.from({ length: 19 }, (_, i) => { const a = Math.PI + (i / 18) * TAU; return [.92 + Math.cos(a) * .27, .07, Math.sin(a) * .2] }), .014, 5, steel(), false)); put(loop, [-.95, 0, 1.15], .28)
  const roller = new Mesh().add(tube([[-1.1, .22, 0], [-.4, .225, 0], [.4, .225, 0], [1.1, .22, 0]], .22, 22, wood('#b98350', 0, 7))).add(tube([[-1.5, .22, 0], [-1.1, .22, 0]], .085, 12, wood('#8d5a32', 0, 3))).add(tube([[1.1, .22, 0], [1.5, .22, 0]], .085, 12, wood('#8d5a32', 0, 3))); put(roller, [-3.6, 0, -2.2], .32); put(roller, [-9.6, 0, -3.3], -.12, 1)
}
/* Lumps of clay, rolls and crumbs. */
const lump = (hex, s) => skin(melt(.25, sphere([0, .3, 0], .42), egg([.35, .22, .12], [.36, .25, .3]), egg([-.3, .2, -.14], [.3, .22, .28])), [-.85, -.02, -.65, .95, .9, .65], .075, (p) => ({ c: dim(linear(hex), 1 + noise(p[0] * 3 + s, p[1] * 3, p[2] * 3) * .1), gloss: .4 }))
put(lump('#2f63b0', 1), [-2.55, 0, .6], .6, 1); put(lump('#c23a4a', 2), [-3.5, 0, 1.45], 2, .8); put(lump('#e7b63c', 3), [4.95, 0, -1.7], 1, .95); put(lump('#ece2cd', 4), [-1.35, 0, -1.55], 3, 1.15); put(lump('#2f8a86', 5), [-12.9, 0, -2.6], 1, 1); put(lump('#d2703a', 6), [-13.1, 0, 2.5], 2.2, .9)
for (const [x, z, a, L, c] of [[-2.1, 2.45, .15, 1.5, '#c23a4a'], [-2, 2.72, .1, 1.25, '#2f63b0'], [4.9, 1.7, 1.2, 1.1, '#e7b63c'], [-12.6, .6, 1.3, 1.5, '#ece2cd']]) put(tube(Array.from({ length: 9 }, (_, i) => [(i / 8 - .5) * L, .085, Math.sin(i * .9 + x) * .05]), (t) => .085 + .012 * Math.sin(t * 14), 10, clay(c)), [x, 0, z], a)
for (let i = 0; i < 46; i++) { const r = .03 + rand() * .05; put(ball(r, 4, clay(['#2f63b0', '#c23a4a', '#ece2cd', '#e7b63c', '#c9533a'][i % 5]), .8), [-4 + rand() * 9, r * .7, .4 + rand() * 2.9], rand() * 6) }
/* A jar with brushes and a cloth of felt with a seam. */
{ const jar = turned([[0, 0], [.42, 0], [.46, .08], [.44, .5], [.47, .86], [.5, .92], [.46, .95], [.41, .88], [.38, .5], [.36, .1], [0, .08]], 28, (_a, k) => clay(k > 2 && k < 4 ? '#2f8a86' : '#dcc7a0', .7), .015); put(jar, [-.2, 0, -2.4]); for (let i = 0; i < 5; i++) { const a = i * 1.3, x = Math.cos(a), z = Math.sin(a); put(tube([[x * .2, .1, z * .2], [x * .42, 1.5 + i * .09, z * .35]], .035, 7, wood(['#b98350', '#8d5a32', '#c99a5c'][i % 3], 1, i)), [-.2, 0, -2.4]); put(tube([[x * .42, 1.5 + i * .09, z * .35], [x * .46, 1.68 + i * .09, z * .38], [x * .5, 1.9 + i * .09, z * .41]], (t) => .07 * (1 - t * .6) + .02, 7, clay(['#3a2c26', '#d9c3a0'][i % 2], .2)), [-.2, 0, -2.4]) } }
{ const felt = new Mesh().skin(26, 20, (u, v) => { const x = (u - .5) * 3.1, z = (v - .5) * 2.5; return [x, .035 + .05 * Math.max(0, noise(x * .9, z * .9, 3)) + .02 * noise(x * 3, z * 3, 5), z] }, { look: (u, v) => { const e = Math.min(u, 1 - u, v, 1 - v); return { c: linear(e > .03 && e < .05 ? '#efe3cb' : '#2c4f49'), gloss: .1 } } }); for (let i = 0; i < felt.uv.length; i++) felt.uv[i] *= 4; put(felt, [2.5, 0, .9], -.14) }
/* The wall behind: plaster, a shelf with boards and jars, and a pin board. Calm and dark, so that words can stand on it. */
{
  const z = -5.3, wallC = linear('#5f4438'), wall = new Mesh().skin(40, 12, (u, v) => [-15 + u * 26, -.4 + v * 8, z + .05 * noise(u * 9, v * 4, 2)], { look: (u, v) => ({ c: dim(wallC, .8 + .25 * noise(u * 14, v * 6, 4)), gloss: .15 }), uv: (_u, _v, p) => [p[0], p[1]] , flip: true }); things.add(wall)
  for (const x of [-11, -3.2, 4.4]) { put(block(6.6, .14, .9, .03, wood('#6a4228', 0, x), [14, 1, 2], false, { light: true }), [x, 3.0, z + .5]); for (const s of [-2.6, 2.6]) put(block(.1, .5, .6, .03, brass('#9a7434'), [1, 1, 1], false, { light: true }), [x + s, 2.7, z + .35]) }
  const pot = (x, hex, h, w) => put(turned([[0, 0], [w * .7, 0], [w, h * .35], [w * .8, h * .75], [w * .5, h * .88], [w * .62, h], [w * .5, h], [0, h * .8]], 20, clay(hex, .6), .02), [x, 3.07, z + .5], x)
  pot(-5.4, '#2f7d78', .9, .42); pot(-4.5, '#b5563a', .65, .36); pot(-1.1, '#d9c5a0', 1.0, .4); pot(3.1, '#b5563a', .8, .44); pot(6.2, '#2b4f83', 1.05, .4); pot(-12.4, '#d9c5a0', .8, .4); pot(-9.2, '#2b4f83', .9, .38)
  put(soccerBall(.4, clay('#d9cfbb', .4), clay('#33313a', .4), 3), [-2.9, 3.47, z + .5], .7, 1, .4); put(soccerBall(.36, clay('#d78f35', .4), clay('#7a2733', .4), 3), [4.6, 3.43, z + .5], .2, 1, .7)
}
/* Window frame between sun and table: only its shade is seen. */
{ const up = (x, y, z) => { const t = 7; return [x + key[0] / key[1] * t, y + t, z + key[2] / key[1] * t] }; for (const o of [-10.5, 0]) { for (const x of [-4.3, -1.5, 1.4, 4.4]) veil.add(tube([up(o + x + 1.2, 0, -4.4), up(o + x - .6, 0, 3.6)], x === -4.3 || x === 4.4 ? .3 : .09, 4, clay('#ffffff'))); for (const [z, r] of [[-4.5, .5], [-1.6, .09], [1.1, .09], [3.8, .45]]) veil.add(tube([up(o - 5, 0, z), up(o + 5, 0, z)], r, 4, clay('#ffffff'))) }
  for (const x of [-16.5, -5.3, 6.2]) veil.place(block(1.3, .1, 12, .02, clay('#ffffff')), up(x, 0, 0)); veil.place(block(30, .1, 3, .02, clay('#ffffff')), up(-5, 0, -6.4)); veil.place(block(30, .1, 4, .02, clay('#ffffff')), up(-5, 0, 6)) }

/* Discs are drawn by the game. Here they only throw shade. */
const stand = new Mesh(); for (const [, at, , , king] of WORKSHOP.discs) stand.place(turned([[0, 0], [.39, 0], [.39, king ? .5 : .33], [0, king ? .5 : .33]], 24, clay('#ffffff')), at)
const o = { key, wide: .03, suns: fast ? 12 : 32, skies: fast ? 20 : 64, far: 5 }
{ const all = new Mesh().add(things).add(stand).add(veil).add(table), { sun, sky } = await bake(all, things.pos, things.nor, { ...o, lift: .012 }); for (let i = 0; i < things.points; i++) { things.surf[i * 4] *= .12 + .88 * sky[i]; things.surf[i * 4 + 1] = sun[i] } }
{
  const W = fast ? 1024 : 1536, H = Math.round(W * field[3] / field[2]), points = [], normals = [], all = new Mesh().add(things).add(stand).add(veil); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { points.push(field[0] + (i + .5) / W * field[2], .03, field[1] + (j + .5) / H * field[3]); normals.push(0, 1, 0) }
  const { sun, sky } = await bake(all, points, normals, o), out = new Uint8Array(W * H * 3)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, x = points[k * 3], z = points[k * 3 + 2], dust = .4 * smooth(.1, .5, fbm(x * .7, z * .7, 3, 4)) * smooth(.0, .4, noise(x * 12, z * 12, 4)), stain = .5 * smooth(.3, .55, fbm(x * .5 + 9, z * 1.4, 8, 3)); out[k * 3] = sun[k] * 255; out[k * 3 + 1] = sky[k] * 255; out[k * 3 + 2] = (.5 + (dust > stain ? dust * .35 : -stain * .4)) * 255 }
  webp(fileURLToPath(new URL('../public/textures/workshop.webp', import.meta.url)), out, W, H, ['-q', '82', '-m', '6'])
}
save(fileURLToPath(new URL('../public/models/workshop.bin', import.meta.url)), [table, things])
