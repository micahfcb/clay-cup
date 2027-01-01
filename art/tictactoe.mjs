/**
 * The schoolyard for tic-tac-toe: a grid of rolled chalk, a school wall with a blackboard for the rounds, and sun through leaves.
 * Writes public/models/tictactoe.bin (1: yard, 2: everything that stands) and public/textures/tictactoe.webp (red: sun,
 * green: sky, blue: paint above the middle, dirt below it). Run: node art/tictactoe.mjs [fast]
 */
import { fileURLToPath } from 'node:url'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { webp } from './lib/image.mjs'
import { fbm, smooth } from './lib/noise.mjs'
import { add, ball, block, brass, clay, dim, egg, flower, limb, linear, melt, Mesh, mixed, noise, random, skin, smoothWay, steel, TAU, tube, turned, unit, weeds, wood } from './lib/things.mjs'
import { YARD } from '../src/scene/grounds/tictactoe/layout.ts'

const { key, field, wall: WALL, board: BOARD, score: SCORE, places: PLACES } = YARD, fast = process.argv.includes('fast'), rand = random(5), K = unit(key)
const ground = new Mesh(), things = new Mesh(), leaves = new Mesh(), count = {}
const part = (name, make) => { const a = things.triangles + ground.triangles; make(); count[name] = things.triangles + ground.triangles - a }
const put = (m, at, yaw = 0, scale = 1, pitch = 0, roll = 0) => things.place(m, at, yaw, scale, pitch, roll)
/** Chalk is a thin roll of clay that was pressed flat on the yard or on a wall. */
const chalk = (points, r, hex, on = 'floor', sides = 7) => {
  const c = linear(hex), m = tube(points.map((p, i) => add(p, [noise(i * .7 + p[0], p[2] * 3, 2) * r * .5, 0, noise(i * .6, p[0] * 3, 7) * r * .5])), (t) => r * (.86 + .2 * noise(t * points.length * .9, points[0][0] * 5, 3)), sides, (t, p) => ({ c: dim(c, .93 + .14 * noise(p[0] * 9, p[2] * 9, p[1] * 9)), gloss: .12 })), k = on === 'floor' ? 1 : 2, base = on === 'floor' ? .006 : BOARD - .012
  for (let i = k; i < m.pos.length; i += 3) m.pos[i] = base + (m.pos[i] - points[0][k]) * .5 + r * .25
  things.add(m)
}
const ringOf = (x, y, r, n = 22, turn = 0) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * TAU + turn) * r, y + Math.sin(i / n * TAU + turn) * r])

/* ---------- Yard ---------- */
part('yard', () => {
  const nx = 78, nz = 32, A = linear('#66737f'), B = linear('#54616e'), C = linear('#7d8585')
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = field[0] + i / nx * field[2], z = field[1] + j / nz * field[3], n = fbm(x * .8, z * .8, 1, 3), c = mixed(mixed(A, B, smooth(-.3, .35, n)), C, smooth(.05, .5, fbm(x * 2.1, z * 2.1, 5, 2)) * .5)
    ground.point([x, fbm(x * 1.2, z * 1.2, 7, 2) * .014 * smooth(1.2, 2, Math.max(Math.abs(x), Math.abs(z))), z], [0, 1, 0], { c, gloss: .18 }, [x * .8 + .3, z * .8])
  }
  const id = (i, j) => j * (nx + 1) + i; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) ground.idx.push(id(i, j), id(i + 1, j + 1), id(i + 1, j), id(i, j), id(i, j + 1), id(i + 1, j + 1))
})
part('grid', () => {
  for (const s of [-.5, .5]) for (const along of [0, 1]) { const points = Array.from({ length: 26 }, (_, i) => { const t = (i / 25 - .5) * 3.06, w = s + .018 * Math.sin(t * 2.2 + s * 9 + along * 2); return along ? [w, 0, t] : [t, 0, w] }); chalk(points, .058, '#f6f0e2', 'floor', 9) }
  // Crumbs of chalk beside the lines.
  for (let i = 0; i < 40; i++) { const s = rand() < .5 ? -.5 : .5, t = (rand() - .5) * 3, o = (rand() - .5) * .28; put(ball(.008 + rand() * .012, 3, clay('#f0eadb', .1)), rand() < .5 ? [s + o, .01, t] : [t, .01, s + o]) }
})
part('drawings', () => {
  // A sun, a flower and a hopscotch, drawn by children who have gone to play elsewhere.
  const sun = [-2.62, -.62]; chalk(ringOf(sun[0], sun[1], .2).map(([x, z]) => [x, 0, z]), .03, '#f5c83e'); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2; chalk([.27, .34, .41 + .05 * (i % 2)].map((r) => [sun[0] + Math.cos(a) * r, 0, sun[1] + Math.sin(a) * r]), .025, '#f5c83e') }
  const f = [2.95, .1]; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; chalk(ringOf(f[0] + Math.cos(a) * .17, f[1] + Math.sin(a) * .17, .095, 12, a).map(([x, z]) => [x, 0, z]), .022, '#ee8fa4') } chalk(ringOf(f[0], f[1], .055, 10).map(([x, z]) => [x, 0, z]), .03, '#f5c83e'); chalk(smoothWay([[f[0] + .05, 0, f[1] + .28], [f[0] + .12, 0, f[1] + .5], [f[0] + .02, 0, f[1] + .78]], 5), .024, '#8fc46a')
  const box = (x, z, w, d) => chalk([[x - w, z - d], [x, z - d], [x + w, z - d], [x + w, z], [x + w, z + d], [x, z + d], [x - w, z + d], [x - w, z], [x - w, z - d]].map(([a, b]) => [a, 0, b]), .026, '#9fd0ea')
  box(-3.75, 1.3, .3, .29); box(-3.75, .72, .3, .29); box(-4.06, .14, .3, .29); box(-3.45, .14, .3, .29); box(-3.75, -.44, .3, .29)
})

/* ---------- The wall: painted bricks below, warm plaster above ---------- */
part('wall', () => {
  const blue = ['#7fb0c4', '#8bbacb', '#74a5ba', '#96c0cc'], w = .56, h = .185, rows = 4
  for (let r = 0; r < rows; r++) for (let x = -5.9 + (r % 2) * w / 2; x < 5.9; x += w) { const bare = noise(x * .9, r * .8, 4) > .55; things.place(block(w - .022, h - .02, .2, .026, { c: bare ? linear('#b96f52') : dim(linear(blue[Math.floor(rand() * 4)]), .92 + rand() * .14), gloss: .35 }, [1, 1, 1], false, { light: true, skip: ['-y', '-z', '-x'] }), [x + w / 2, h * (r + .5), WALL + .02 + (rand() - .5) * .014]) }
  put(block(11.8, h * rows, .1, .01, clay('#5d7680', .1), [1, 1, 1], false, { light: true, skip: ['-y', '-z'] }), [0, h * rows / 2, WALL + .03])
  put(block(11.9, .1, .22, .03, (p) => ({ c: dim(linear('#f3ead6'), .95 + .08 * noise(p[0] * 2, 1, 1)), gloss: .35 }), [26, 1, 1], false, { light: true, skip: ['-z'] }), [0, h * rows + .04, WALL + .01])
  // Plaster, spread with a broad tool.
  things.skin(70, 16, (u, v) => { const x = -5.9 + u * 11.8, y = h * rows + v * 3.2; return [x, y, WALL + .07 + .03 * fbm(x * .9, y * 2.4, 3, 2)] }, { flip: true, look: (_u, _v, p) => ({ c: dim(mixed(linear('#eebf6c'), linear('#f4d28c'), smooth(-.3, .4, fbm(p[0] * .7, p[1] * 1.1, 8, 3))), 1), gloss: .2 }), uv: (_u, _v, p) => [p[0] * .8, p[1] * .8] })
  // Dust and weeds where wall and yard meet.
  for (const [x, n, t] of [[-1.95, 7, .2], [-3.4, 8, .26], [1.3, 5, .13], [2.1, 7, .2], [3.6, 9, .28], [-.6, 4, .1]]) { put(weeds(rand, n, t), [x, 0, WALL + .17]); if (rand() < .7) put(flower(rand, '#f4efe2'), [x + .08, 0, WALL + .2]) }
})
/* ---------- The blackboard with three places for each side ---------- */
part('blackboard', () => {
  const W = 3.78, H = .8, D = .09, low = SCORE - H / 2, high = SCORE + H / 2, slate = linear('#2c4f45')
  things.skin(54, 12, (u, v) => [(u - .5) * W, low + v * H, BOARD - .02], { flip: true, look: (_u, _v, p) => { const smear = smooth(-.05, .6, fbm(p[0] * 1.1 + p[1] * .8, p[1] * 2.6 - p[0] * .5, 4, 3)); return { c: mixed(slate, linear('#8ea59a'), .42 * smear), gloss: .15 } }, uv: (_u, _v, p) => [p[0] * .7, p[1] * .7] })
  const frame = (w, h, x, y, along) => { const b = block(w, h, D * 1.6, .025, wood('#a9713c', along, x + y), [along ? 1 : 16, along ? 4 : 1, 1], along === 1, { light: true, skip: ['-z'] }); put(b, [x, y, BOARD - .01]) }
  frame(W + .2, .1, 0, high + .03, 0); frame(W + .2, .1, 0, low - .03, 0); frame(.1, H + .14, -W / 2 - .04, SCORE, 1); frame(.1, H + .14, W / 2 + .04, SCORE, 1)
  for (const x of [-1, 1]) for (const y of [high + .03, low - .03]) put(ball(.028, 5, brass('#e3ac48'), .6), [x * (W / 2 + .04), y, BOARD + .066], 0, 1, Math.PI / 2)
  // A ledge with chalk and a sponge.
  put(block(1.5, .045, .16, .015, wood('#8f5d31', 0, 4), [6, 1, 1], false, { light: true, skip: ['-z'] }), [0, low - .09, BOARD + .09])
  for (const [x, c, a] of [[-.52, '#f6f0e2', .1], [-.3, '#ee8fa4', -.06], [.42, '#f5c83e', .05]]) put(tube([[-.085, 0, 0], [.085, 0, 0]], .026, 7, clay(c, .12)), [x, low - .04, BOARD + .1], a); put(block(.24, .09, .11, .03, (p) => ({ c: linear(p[1] > 0 ? '#e2a23e' : '#3f4a58'), gloss: .1 }), [1, 2, 1], false, { light: true }), [.1, low - .022, BOARD + .09], .05)
  // Rings of chalk wait for the rosettes. A line parts the two sides.
  const onWall = (points, r, c, n) => chalk(points.map(([x, y]) => [x, y, 0]), r, c, 'wall', n)
  for (const s of [-1, 1]) for (const x of PLACES) onWall(ringOf(x * s, SCORE, .215, 22, x), .016, '#efeadb', 5)
  onWall(Array.from({ length: 9 }, (_, i) => [.012 * Math.sin(i), low + .1 + i / 8 * (H - .2)]), .017, '#efeadb', 5)
})
part('bell', () => {
  const at = [2.26, .98, WALL + .36]
  put(turned([[.0, -.02], [.125, -.02], [.14, 0], [.115, .05], [.085, .12], [.075, .19], [.05, .235], [0, .25]], 20, brass('#e6ae45')), at); put(ball(.032, 6, brass('#a8742c')), [at[0], at[1] - .05, at[2]]); things.add(tube([[at[0], at[1] + .25, at[2]], [at[0], at[1] + .33, at[2]], [at[0], at[1] + .35, at[2] - .14], [at[0], at[1] + .33, WALL + .08]], .02, 6, steel('#56606a')))
  things.add(tube(smoothWay([[at[0], at[1] - .07, at[2]], [at[0] + .01, at[1] - .2, at[2] + .01], [at[0] - .01, at[1] - .34, at[2]]], 4), .013, 5, clay('#d8cdb4', .15))); put(ball(.034, 5, clay('#c84f3a', .3)), [at[0] - .01, at[1] - .36, at[2]])
})

/* ---------- Left behind in the break ---------- */
part('satchel', () => {
  const m = new Mesh(), hide = (k = 1) => (p) => ({ c: dim(linear('#a8552f'), k * (.92 + .16 * noise(p[0] * 7, p[1] * 7, p[2] * 7))), gloss: .62 }), strap = clay('#6b3320', .5)
  m.place(block(.82, .58, .26, .07, hide(), [6, 5, 2]), [0, .3, 0]); m.place(block(.84, .36, .05, .024, hide(1.14), [6, 4, 1]), [0, .44, .15], 0, 1, -.05); m.place(block(.84, .05, .3, .024, hide(1.14), [6, 1, 2]), [0, .605, .01])
  m.place(block(.56, .2, .05, .024, hide(.9), [4, 2, 1]), [0, .14, .14])
  for (const x of [-.24, .24]) { m.place(block(.075, .4, .03, .012, strap, [1, 4, 1]), [x, .38, .185], 0, 1, -.05); m.place(block(.12, .1, .03, .014, brass('#e3ac48')), [x, .25, .2]); m.place(block(.05, .04, .045, .01, strap), [x, .25, .205]) }
  m.add(tube(smoothWay([[-.13, .62, 0], [-.1, .74, 0], [.1, .74, 0], [.13, .62, 0]], 4), .027, 7, strap)); m.add(tube(smoothWay([[.4, .5, -.05], [.56, .3, .08], [.6, .05, .24], [.38, .03, .36], [.1, .035, .33]], 5), .03, 6, strap))
  put(m, [-2.6, 0, -1.72], .3, 1, -.1)
})
part('chalk box', () => {
  const m = new Mesh(), card = clay('#d9644a', .25), tints = ['#f6f0e2', '#f5c83e', '#ee8fa4', '#9fd0ea', '#8fc46a', '#f6f0e2', '#e98a4a']
  for (const z of [-.13, .13]) m.place(block(.46, .2, .025, .01, card, [2, 1, 1], false, { light: true }), [0, .1, z]); for (const x of [-.22, .22]) m.place(block(.025, .2, .26, .01, card, [1, 1, 1], false, { light: true }), [x, .1, 0]); m.place(block(.44, .02, .25, .006, clay('#8d3b2c'), [1, 1, 1], false, { light: true }), [0, .015, 0])
  tints.forEach((t, i) => m.place(tube([[0, 0, 0], [0, .24, 0]], .034, 7, clay(t, .12)), [(i % 4 - 1.5) * .1 + .02, .03, i < 4 ? -.06 : .06], 0, 1, .06 * (i % 3 - 1), .1 * (i % 2 - .5)))
  put(m, [-2.12, 0, -1.22], -.35, 1.05)
  for (const [x, z, a, c] of [[-1.82, -1.02, .5, '#f6f0e2'], [-1.95, 1.3, -.7, '#f5c83e'], [1.9, -1.18, .9, '#9fd0ea']]) put(tube([[-.12, 0, 0], [0, .002, 0], [.12, 0, 0]], .036, 8, clay(c, .12)), [x, .036, z], a)
})
part('lunch and sparrows', () => {
  const box = new Mesh(), tin = clay('#3f8fa0', .8)
  box.place(block(.5, .16, .34, .04, tin, [3, 1, 2], false, { skip: ['-y', '+y'] }), [0, .08, 0]); box.place(block(.46, .02, .3, .01, clay('#2c6672'), [1, 1, 1], false, { light: true }), [0, .05, 0]); box.place(block(.5, .33, .045, .02, tin, [3, 2, 1]), [0, .27, -.2], 0, 1, -.28)
  box.place(block(.22, .07, .22, .02, (p) => ({ c: linear(Math.abs(p[1]) > .018 ? '#e9c98f' : '#7fae4c'), gloss: .25 }), [2, 4, 2]), [-.1, .12, .01], .2); box.place(ball(.085, 8, (p) => ({ c: mixed(linear('#cf3f2e'), linear('#e8b23e'), smooth(-.02, .07, p[0])), gloss: .8 })), [.13, .13, .02]); box.place(tube([[0, 0, 0], [.012, .05, 0]], .009, 4, clay('#5a3a24')), [.13, .2, .02])
  put(box, [2.56, 0, -1.3], -.42, 1.08)
  const coat = linear('#9a6a45'), pale = linear('#eadcc4'), dark = linear('#4d3527'), cap = linear('#7d4a33')
  const body = melt(.05, egg([0, .15, 0], [.16, .115, .115]), egg([.13, .25, 0], [.088, .082, .08])), tail = limb([[-.12, .15, 0, .04], [-.32, .19, 0, .026]]), wings = melt(.01, egg([-.04, .165, .088], [.135, .07, .04]), egg([-.04, .165, -.088], [.135, .07, .04])), all = (p) => Math.min(melt(.03, body, tail)(p), wings(p))
  const bird = skin(all, [-.38, .0, -.17, .26, .36, .17], .03, (p) => ({ c: wings(p) < .008 ? (Math.sin(p[0] * 70) > .35 ? dark : coat) : p[1] > .285 ? cap : p[0] > .12 && p[1] < .225 ? dark : p[1] < .14 || p[0] > .1 ? pale : p[0] < -.2 ? dark : coat, gloss: .3 }))
  for (const s of [-1, 1]) { bird.place(ball(.016, 5, { c: linear('#17131a'), gloss: 1 }), [.175, .268, s * .062]); bird.add(tube([[.01, .06, s * .045], [.025, .0, s * .05]], .011, 4, clay('#c98a4e'))) ; for (const d of [-.03, 0, .03]) bird.add(tube([[.025, .008, s * .05], [.075, .006, s * .05 + d]], .009, 3, clay('#c98a4e'))) }
  bird.add(tube([[.19, .25, 0], [.255, .235, 0]], (t) => .026 * (1 - t * .85), 5, clay('#3b3540', .5)))
  for (const [x, z, a, s, p] of [[2.12, -.62, 2.7, 1.02, .0], [2.72, -.52, .9, .94, .22], [-1.98, .02, -.5, .98, 0]]) put(bird, [x, 0, z], a, s, 0, -p)
  for (let i = 0; i < 9; i++) put(ball(.014 + rand() * .012, 4, clay('#e9c98f', .2), .7), [2.4 + (rand() - .5) * .5, .012, -.7 + (rand() - .5) * .3])
})
part('rope', () => {
  const way = smoothWay([[1.96, .03, 1.5], [2.1, .03, 1.22], [2.5, .03, 1.1], [2.86, .03, 1.32], [2.72, .03, 1.62], [2.35, .05, 1.52], [2.45, .03, 1.18], [2.95, .03, .98], [3.35, .03, 1.1]], 7); things.add(tube(way, .027, 6, (t, p) => ({ c: linear(Math.sin(t * 190) > 0 ? '#f0e6d0' : '#d9584a'), gloss: .2 })))
  for (const [a, b] of [[way[0], [1.9, .05, 1.76]], [way.at(-1), [3.6, .05, 1.28]]]) { const d = [b[0] - a[0], 0, b[2] - a[2]], n = Math.hypot(...d), m = turned([[0, 0], [.03, 0], [.045, .03], [.036, .1], [.046, .2], [.04, .28], [0, .3]], 12, (_a, k) => clay(k > 2 && k < 4 ? '#3f8fa0' : '#c98a4e', .6)); things.place(m, [a[0], .05, a[2]], Math.atan2(d[0], d[2]), 1, Math.PI / 2) ; void n }
})
part('wide screens', () => {
  // A tree in a ring of bricks on the right, jumpers that were goalposts on the left.
  const bark = (p) => ({ c: dim(mixed(linear('#a79678'), linear('#8d7a5e'), smooth(-.2, .3, noise(p[0] * 5, p[1] * 2, p[2] * 5))), 1), gloss: .25 }); things.add(tube([[4.3, 0, -.9], [4.34, .6, -.92], [4.3, 1.6, -.98], [4.42, 3.2, -1]], (t) => .27 - .08 * t + .09 * (1 - t) ** 8, 14, (_t, p) => bark(p), false))
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; put(block(.25, .2, .17, .03, { c: dim(linear('#c27a58'), .88 + rand() * .22), gloss: .3 }, [1, 1, 1], false, { light: true }), [4.3 + Math.cos(a) * .68, .09, -.9 + Math.sin(a) * .68], -a + Math.PI / 2) } put(turned([[.62, .08], [.4, .14], [0, .16]], 18, clay('#6b4a36', .15), .05), [4.3, 0, -.9])
  for (const [x, z, c, d] of [[-4.45, -1.35, '#d8573f', '#f0d9a8'], [-3.45, -1.5, '#4f7a4c', '#e8a23e']]) { for (let i = 0; i < 3; i++) put(ball(.3, 9, (p) => ({ c: linear(Math.sin(p[2] * 40 + i) > .5 ? d : c), gloss: .1 }), .26), [x + (rand() - .5) * .1, .06 + i * .1, z + (rand() - .5) * .08], rand() * 3, 1 - i * .12) }
  for (const [x, z] of [[-5.1, -.3], [4.9, .9], [4.5, 1.5], [-4.9, 1.6]]) for (let i = 0; i < 2; i++) put(weeds(rand, 7, .16), [x + rand() * .2, 0, z + rand() * .2])
})
part('fallen leaves', () => { for (const [x, z, a, c] of [[1.78, 1.62, .4, '#d9a13c'], [3.2, -.3, 1.9, '#9db84a'], [2.05, .98, 2.6, '#c9803a'], [-1.75, -1.62, 1.1, '#b9b04a'], [3.5, .6, .2, '#d9a13c'], [-2.9, 1.0, 2, '#c9803a']]) { const m = new Mesh().skin(6, 6, (u, v) => { const t = v, w = .075 * Math.sin(Math.PI * Math.min(t * 1.02, 1)) ** .7; return [(t - .5) * .24, .022 + .03 * (u - .5) ** 2 * 4 + .012 * Math.sin(t * 4), (u - .5) * 2 * w] }, { flip: true, look: (u) => ({ c: dim(linear(c), Math.abs(u - .5) < .1 ? .75 : 1), gloss: .35 }) }); put(m, [x, 0, z], a, 1.15) } })

/* ---------- Made by hand: nothing is quite straight ---------- */
for (let i = 0; i < things.pos.length; i += 3) { const [x, y, z] = [things.pos[i], things.pos[i + 1], things.pos[i + 2]], k = y > .05 && (Math.abs(x) > 2 || z > WALL + .35) ? 1 : .2; things.pos[i] += noise(x * 1.7, z * 1.7, y * 2 + 1) * .014 * k; things.pos[i + 2] += noise(x * 1.7, z * 1.7, y * 2 + 30) * .01 * k }

/* ---------- Leaves above the picture. Only their shade is seen ---------- */
{
  const clusters = [[2.9, 1.0, .85, 46], [3.9, -.4, 1.2, 80], [2.5, 1.9, .7, 34], [3.3, -2.1, .9, 46], [-4.3, -1.9, 1.1, 60], [-3.2, -2.3, .6, 20], [-4.6, 1.4, .8, 34], [1.85, -1.75, .35, 7], [1.75, 1.55, .3, 6]]
  for (const [x, z, r, n] of clusters) for (let i = 0; i < n; i++) { const a = rand() * TAU, q = Math.sqrt(rand()) * r, h = 3.4 + rand() * 1.1, t = h / K[1], c = [x + Math.cos(a) * q + K[0] * t, h, z + Math.sin(a) * q + K[2] * t], s = .1 + rand() * .09, b = rand() * TAU, d = [Math.cos(b) * s * 1.5, (rand() - .5) * s, Math.sin(b) * s * 1.5], e = [-Math.sin(b) * s * .7, (rand() - .5) * s, Math.cos(b) * s * .7], ids = [add(c, d, -1), add(c, e), add(c, d), add(c, e, -1)].map((p) => leaves.point(p, [0, 1, 0], { c: [0, 0, 0] })); leaves.idx.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]) }
}

/* ---------- Light ---------- */
const o = { key, wide: .02, suns: fast ? 12 : 32, skies: fast ? 20 : 64, far: 1.6 }, all = new Mesh().add(things).add(ground).add(leaves)
{ const { sun, sky } = await bake(all, things.pos, things.nor, { ...o, lift: .006 }); for (let i = 0; i < things.points; i++) { things.surf[i * 4] *= .12 + .88 * sky[i]; things.surf[i * 4 + 1] = sun[i] } }
{
  const W = fast ? 1024 : 2048, H = Math.round(W * field[3] / field[2]), w = W >> 1, h = H >> 1, points = [], normals = [], occluder = new Mesh().add(things).add(leaves)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { points.push(field[0] + (i + .5) / w * field[2], .006, field[1] + (j + .5) / h * field[3]); normals.push(0, 1, 0) }
  const { sun, sky } = await bake(occluder, points, normals, o), out = new Uint8Array(W * H * 3)
  const at = (a, u, v) => { const x = Math.min(Math.max(u * w - .5, 0), w - 1.001), y = Math.min(Math.max(v * h - .5, 0), h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - g) + (a[(j + 1) * w + i] * (1 - f) + a[(j + 1) * w + i + 1] * f) * g }, line = (d, wide) => smooth(wide + .02, wide - .02, d)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + .5) / W, v = (j + .5) / H, x = field[0] + u * field[2], z = field[1] + v * field[3], k = (j * W + i) * 3, wob = noise(x * 2.5, z * 2.5, 2) * .015, m = Math.max(Math.abs(x), Math.abs(z))
    // An old painted line of the ball court crosses the yard, and dust lies beside the chalk.
    const near = m < 1.6 ? Math.min(Math.abs(Math.abs(x) - .5), Math.abs(Math.abs(z) - .5)) : 9, grain = noise(x * 34, z * 34, 6) * .5 + noise(x * 13, z * 13, 3) * .5
    const paint = Math.max(.8 * line(Math.abs(Math.hypot(x, z - .2) + wob - 2.35), .05) * smooth(-.35, .15, fbm(x * 2.2, z * 2.2, 4, 3) + .05) * smooth(-.6, .1, grain + .25), .5 * smooth(.2, .03, near + .05 * grain) * smooth(-.2, .5, grain + .1))
    const dirt = Math.max(.3 * smooth(.1, .5, fbm(x * 1.4 + 5, z * 1.4, 11, 4)), .24 * smooth(.3, .6, noise(x * 21, z * 21, 21)))
    out[k] = Math.round(at(sun, u, v) * 255); out[k + 1] = Math.round(at(sky, u, v) * 255); out[k + 2] = Math.round(Math.min(Math.max(.5 + paint * .5 - dirt * .5 * (1 - paint), 0), 1) * 255)
  }
  webp(fileURLToPath(new URL('../public/textures/tictactoe.webp', import.meta.url)), out, W, H, ['-q', '86', '-sharp_yuv', '-m', '6'])
}
for (const [n, m] of Object.entries(count)) console.log(' ', n, m)
save(fileURLToPath(new URL('../public/models/tictactoe.bin', import.meta.url)), [ground, things])
