/** Things of the street and the workshop that several places share. Sizes in squares of a board. */
import { add, ball, block, cross, dim, linear, Mesh, mixed, RELIEF, smoothWay, tube, turned, unit } from '../../src/scene/mesh.ts'
import { noise, random } from './noise.mjs'
import { egg, limb, melt, carve, skin, sphere } from './sculpt.mjs'

export const TAU = Math.PI * 2
export const clay = (hex, gloss = .4) => ({ c: linear(hex), gloss })
export const brass = (hex = '#dca23a') => ({ c: linear(hex), gloss: .8, metal: 1 })
export const steel = (hex = '#aeb4bd') => ({ c: linear(hex), gloss: .7, metal: .85 })
/** Wood: lighter and darker lines along the plank. `along` is the axis of the grain. */
export const wood = (hex, along = 2, seed = 0) => { const a = linear(hex); return (...given) => { const p = given.find(Array.isArray), q = [p[0] * 16, p[1] * 16, p[2] * 16]; q[along] = p[along] * 1.1; const n = noise(q[0] + seed * 7, q[1] + q[2], seed) * .6 + noise(q[0] * 2.3 + seed, q[1] * 2.3 + q[2] * 2.3, seed + 5) * .4; return { c: dim(a, 1 + n * .3), gloss: .55 } } }

/** A ball of 12 dark and 20 light patches, each slightly puffed, with a groove between them. */
export function soccerBall(r, light, dark, n = 3) {
  const m = new Mesh(), f = (1 + Math.sqrt(5)) / 2, V = []
  for (const a of [-1, 1]) for (const b of [-f, f]) V.push([0, a, b], [a, b, 0], [b, 0, a])
  const near = (i, j) => i !== j && Math.hypot(...V[i].map((x, k) => x - V[j][k])) < 2.01, cutAt = (i, j) => V[i].map((x, k) => x * 2 / 3 + V[j][k] / 3)
  const face = (points, look) => {
    const c = points.reduce((s, p) => add(s, p, 1 / points.length), [0, 0, 0]), axis = unit(c), x = unit([points[0][0] - c[0], points[0][1] - c[1], points[0][2] - c[2]]), y = cross(axis, x), angle = (p) => Math.atan2(p.reduce((s, v, k) => s + (v - c[k]) * y[k], 0), p.reduce((s, v, k) => s + (v - c[k]) * x[k], 0))
    const ring = [...points].sort((p, q) => angle(p) - angle(q))
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length], ids = []
      for (let s = 0; s <= n; s++) { const row = []; for (let t = 0; t <= s; t++) { const k = s / n, w = s ? t / s : 0, at = unit(c.map((v, a) => v + (p[a] + (q[a] - p[a]) * w - v) * k)), edge = Math.max(k - .78, 0) / .22, out = unit(c.map((v, a) => p[a] + (q[a] - p[a]) * w - v)); row.push(m.point(at.map((v) => v * r * (1 - .035 * edge * edge)), unit(add(at, out, edge * .9)), { ...look, sky: 1 - .35 * edge }, [(at[0] + at[1] * .4) * r * RELIEF, (at[2] + at[1] * .6) * r * RELIEF])) } ids.push(row) }
      for (let s = 0; s < n; s++) for (let t = 0; t <= s; t++) { m.idx.push(ids[s][t], ids[s + 1][t], ids[s + 1][t + 1]); if (t < s) m.idx.push(ids[s][t], ids[s + 1][t + 1], ids[s][t + 1]) }
    })
  }
  for (let i = 0; i < 12; i++) face(V.flatMap((_, j) => (near(i, j) ? [cutAt(i, j)] : [])), dark)
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (near(i, j) && near(j, k) && near(i, k)) face([cutAt(i, j), cutAt(j, i), cutAt(j, k), cutAt(k, j), cutAt(k, i), cutAt(i, k)], light)
  return m
}
export function bench(long, tall, deep) {
  const m = new Mesh(), plank = deep / 3
  for (let i = 0; i < 3; i++) m.place(block(plank - .03, .075, long, .022, wood(['#8f5f38', '#a06d42', '#7e5230'][i], 2, i), [1, 1, 12], true, { light: true, skip: ['-y'] }), [(i - 1) * plank, tall - .0375 + (i === 1 ? -.006 : 0), (i - 1) * .03])
  // Grain: the relief is pulled long along the plank.
  for (let i = 0; i < m.uv.length; i += 2) { m.uv[i] *= .1; m.uv[i + 1] *= 1.6 }
  for (const z of [-long / 2 + .35, long / 2 - .35]) {
    m.place(block(deep - .06, .06, .12, .015, steel('#4d555c'), [1, 1, 1], false, { light: true }), [0, tall - .1, z])
    for (const x of [-deep / 2 + .1, deep / 2 - .1]) m.add(tube([[x, tall - .12, z], [x * 1.12, 0, z]], .035, 6, steel('#4d555c')))
    for (let i = 0; i < 3; i++) m.place(ball(.022, 4, brass(), .6), [(i - 1) * plank, tall, z + (i - 1) * .03])
  }
  return m
}
export function bottle(tint, tall = .42) { return turned([[0, 0], [.075, .004], [.082, .02], [.082, tall * .55], [.06, tall * .7], [.03, tall * .8], [.03, tall * .95], [.036, tall * .96], [.036, tall], [0, tall]], 8, (_a, k) => (k > 6 ? clay('#e9dfc9') : { c: linear(tint), gloss: .95 })) }
export function crate(tints) {
  const m = new Mesh(), w = .62, d = .5, h = .3, side = clay('#c8452f', .45)
  for (const y of [.05, .15, .25]) { for (const z of [-d / 2, d / 2]) m.place(block(w, .07, .03, .012, side, [2, 1, 1], false, { light: true }), [0, y, z]); for (const x of [-w / 2, w / 2]) m.place(block(.03, .07, d, .012, side, [1, 1, 2], false, { light: true }), [x, y, 0]) }
  m.place(block(w, .02, d, .008, clay('#8d2f22'), [1, 1, 1], false, { light: true }), [0, .012, 0])
  tints.forEach((t, i) => t && m.place(bottle(t), [((i % 3) - 1) * .19, .02, (i < 3 ? -.5 : .5) * .22], i, 1, .03 * (i % 2), .04 * ((i % 3) - 1)))
  return m
}
export function cone(tall = .42) { return turned([[0, 0], [.19, 0], [.2, .015], [.19, .035], [.125, .045], [.1, tall * .36], [.1, tall * .361], [.07, tall * .62], [.07, tall * .621], [.03, tall * .96], [.018, tall], [0, tall]], 16, (_a, k) => clay(k >= 6 && k < 8 ? '#f0e7d2' : '#e8692a', .45), .02) }
export function weeds(rand, count, tall, tints = ['#6f8a3a', '#8aa548', '#57732f']) {
  const m = new Mesh()
  for (let i = 0; i < count; i++) { const a = rand() * TAU, h = tall * (.5 + rand() * .7), lean = .25 + rand() * .6, r = .05 * rand(), c = linear(tints[i % tints.length]); m.add(tube([0, .35, .7, 1].map((t) => [Math.cos(a) * (r + lean * h * t * t), h * (t - .25 * t * t * lean), Math.sin(a) * (r + lean * h * t * t)]), (t) => .02 * (1 - t * .85), 4, (t) => ({ c: mixed(dim(c, .6), c, t), gloss: .35 }), false)) }
  return m
}
export function flower(rand, tint) { const m = new Mesh(), h = .14 + rand() * .1, x = (rand() - .5) * .08; m.add(tube([[0, 0, 0], [x * .5, h * .6, 0], [x, h, 0]], .01, 4, clay('#6f8a3a'), false)); for (let i = 0; i < 5; i++) m.place(ball(.028, 3, clay(tint), .5), [x + Math.cos(i / 5 * TAU) * .035, h, Math.sin(i / 5 * TAU) * .035]); m.place(ball(.022, 3, clay('#f2c230')), [x, h + .012, 0]); return m }
/** A wire bicycle that stands along x, wheels at the floor. */
export function bike(tint) {
  const m = new Mesh(), R = .5, hub = [[-.72, R, 0], [.74, R, 0]], frame = clay(tint, .8), ringOf = (r, w, look, c) => m.add(tube(Array.from({ length: 29 }, (_, i) => [c[0] + Math.cos(i / 28 * TAU) * r, c[1] + Math.sin(i / 28 * TAU) * r, c[2]]), w, 5, look, false))
  for (const c of hub) { ringOf(R - .04, .042, clay('#2f2b2c', .3), c); ringOf(R - .1, .014, brass(), c); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; m.add(tube([c, [c[0] + Math.cos(a) * (R - .1), c[1] + Math.sin(a) * (R - .1), c[2]]], .006, 3, steel(), false)) } m.place(ball(.05, 4, brass()), c) }
  const seat = [-.24, 1, 0], crank = [-.08, R - .03, 0], head = [.52, .98, 0], low = [.56, .82, 0], bar = (a, b, r = .034) => m.add(tube([a, b], r, 6, frame))
  bar(hub[0], crank, .024); bar(hub[0], [-.22, .92, 0], .024); bar(crank, seat); bar(crank, low); bar([-.2, .9, 0], head); bar(head, hub[1], .028)
  m.add(tube([seat, [-.26, 1.1, 0]], .02, 5, steel())); m.place(block(.3, .07, .15, .034, clay('#4a2f22', .5)), [-.28, 1.13, 0]); m.add(tube([head, [.5, 1.14, 0]], .02, 5, steel())); m.add(tube([[.36, 1.16, -.26], [.5, 1.16, -.16], [.52, 1.16, 0], [.5, 1.16, .16], [.36, 1.16, .26]], .018, 5, steel()))
  for (const s of [-1, 1]) m.add(tube([[.38, 1.16, s * .25], [.26, 1.16, s * .28]], .03, 6, clay('#4a2f22'))); ringOf(.1, .014, brass(), [crank[0], crank[1], .05]); return m
}
/** A cat that sleeps, curled up, about one square long. Seen from above: head, two ears, a long tail around the body. */
export function cat() {
  const fur = linear('#d08238'), pale = linear('#f1dfc2'), dark = linear('#8f4a1c'), ink = linear('#3a2620')
  const body = melt(.08, egg([-.1, .15, -.02], [.36, .19, .25]), egg([-.28, .13, .06], [.2, .16, .2]), limb([[.1, .07, .18, .065], [.3, .05, .26, .055]]))
  const head = melt(.025, egg([.33, .2, .04], [.17, .135, .165]), limb([[.34, .27, .13, .055], [.3, .36, .18, .012]]), limb([[.34, .27, -.06, .055], [.3, .36, -.11, .012]]), egg([.46, .16, .05], [.06, .05, .07]))
  const tail = limb([[-.4, .1, .1, .07], [-.36, .08, .3, .065], [-.14, .07, .37, .06], [.08, .06, .35, .05]])
  const near = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < r
  const coat = melt(.02, body, head)
  return skin((p) => Math.min(coat(p), tail(p)), [-.55, -.02, -.36, .6, .46, .5], .034, (p) => {
    const c = near(p, [.45, .24, .11], .038) || near(p, [.45, .24, -.03], .038) ? ink : near(p, [.52, .17, .05], .035) ? linear('#c9736a') : near(p, [.46, .13, .05], .1) || tail(p) < .01 && p[0] > .0 ? pale : Math.sin((tail(p) < .01 ? p[0] : p[0] + Math.abs(p[2]) * .4) * 30) > .3 && p[0] < .36 && p[1] > .09 ? dark : fur
    return { c, gloss: .35 }
  })
}
export function sneaker(tint) {
  const foot = melt(.05, limb([[-.13, .1, 0, .075], [.02, .09, 0, .08], [.16, .07, 0, .075]]), limb([[-.13, .12, 0, .07], [-.12, .2, 0, .06]])), sole = (p) => Math.max(melt(.03, limb([[-.14, .035, 0, .09], [.02, .035, 0, .085], [.17, .035, 0, .092]]))(p), p[1] - .045, -p[1])
  return skin((p) => Math.min(foot(p), sole(p)), [-.27, -.02, -.14, .3, .3, .14], .024, (p) => ({ c: linear(p[1] < .05 ? '#f1e9d8' : p[0] > .17 ? '#f1e9d8' : tint), gloss: .4 }))
}
export { add, ball, block, carve, cross, dim, egg, limb, linear, melt, Mesh, mixed, noise, random, RELIEF, skin, smoothWay, sphere, tube, turned, unit }
