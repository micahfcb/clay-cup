/** Things of the beach. Sizes in squares of a board, each with its foot at y 0. */
import { add, ball, block, brass, clay, dim, linear, Mesh, mixed, noise, skin, smoothWay, TAU, tube, turned, wood } from './lib/things.mjs'

export function parasol(a, b, r = 1.3, tall = 2.1) {
  const m = new Mesh(), n = 12; m.add(tube([[0, 0, 0], [0, tall / 2, 0], [0, tall + .12, 0]], .04, 7, wood('#c79a62', 1)))
  const at = (u, v, under) => { const q = u * TAU, rib = Math.abs(((u * n) % 1 + 1) % 1 - .5) * 2, R = r * v * (1 - .035 * (1 - rib) * v), y = tall - .5 * v * v * r * .75 - (1 - rib) * .05 * v; return [Math.cos(q) * R, y - (under ? .025 : 0), Math.sin(q) * R] }
  for (const under of [false, true]) m.skin(n * 4, 5, (u, v) => at(u, v, under), { seams: true, flip: !under, look: (u, v) => ({ c: under ? dim(Math.floor(u * n) % 2 ? a : b, .5) : Math.floor(u * n) % 2 ? a : b, gloss: .18, sky: under ? .5 : 1 }), uv: (u, v, p) => [p[0], p[2]] })
  for (let i = 0; i < n * 3; i++) { const p = at((i + .5) / n / 3, 1, false); m.place(ball(.05, 3, { c: Math.floor(i / 3) % 2 ? a : b, gloss: .18 }, .9), [p[0], p[1] - .03, p[2]]) }
  m.place(ball(.075, 6, brass()), [0, tall + .14, 0]); return m
}
/** A small clay sailing boat that lies along x. */
export function boat(hull, sail) {
  const m = new Mesh(), L = .95, W = .34, form = (u, v) => { const t = u * 2 - 1, w = W * Math.max(1 - Math.abs(t) ** 2.6, 0) ** .7, a = v * Math.PI; return [t * L * (1 + .05 * Math.sin(a) ** 2), .32 - Math.sin(a) * (.34 + .0 * t) + .1 * t * t, Math.cos(a) * w] }
  const shell = [0, .14, .24, .76, .86, 1]
  for (const inside of [false, true]) m.skin(16, 5, (u, v) => { const p = form(Math.min(Math.max(u, .002), .998), v); return inside ? [p[0] * .95, p[1] + .035, p[2] * .88] : p }, { vs: shell, seams: true, flip: inside, look: (_u, v) => ({ c: inside ? linear('#c89a62') : v < .14 || v > .86 ? linear('#f4ead2') : linear(hull), gloss: .7, sky: inside ? .6 : 1 }) })
  for (const s of [0, 1]) m.add(tube(Array.from({ length: 13 }, (_, i) => { const p = form(.01 + i / 12 * .98, s); return [p[0], p[1] + .02, p[2]] }), .03, 5, wood('#a9713f', 0)))
  for (const x of [-.45, .25]) m.place(block(.16, .04, W * 1.7, .012, wood('#b98250', 2), [1, 1, 2], false, { light: true }), [x, .27, 0])
  m.add(tube([[.05, .05, 0], [.05, 1, 0], [.05, 1.95, 0]], .03, 6, wood('#9a6a3c', 1))); m.add(tube([[.05, .48, 0], [-.4, .5, .18], [-.85, .52, .3]], .022, 5, wood('#9a6a3c', 0)))
  for (const flip of [false, true]) m.skin(8, 8, (u, v) => { const h = 1 - v, w = .86 * v ** .9 * u; return [.02 - w * .94, .54 + h * 1.35, .34 * u * v * .95 + .16 * Math.sin(u * Math.PI) * v + (flip ? -.012 : .012)] }, { seams: true, flip, look: (u, v) => ({ c: Math.floor(v * 5 + .3) % 2 ? linear(sail) : linear('#f7eedb'), gloss: .2 }) })
  return m
}
export function shell(tint, r = .13) {
  const c = linear(tint), pale = linear('#fbeed8'); return new Mesh().skin(18, 3, (u, v) => { const a = (u - .5) * 2.5, R = r * v * (1 + .07 * Math.cos(u * 9 * TAU)) * (1 - .1 * Math.abs(u - .5)); return [Math.sin(a) * R, .012 + r * .5 * Math.sin(v * Math.PI * .8) * (1 + .12 * Math.cos(u * 9 * TAU)) * Math.cos(a * .6), Math.cos(a) * R - r * .4] }, { flip: false, look: (u, v) => ({ c: mixed(c, pale, .5 + .5 * Math.cos(u * 9 * TAU)), gloss: .6 }) })
}
/** Four towers, a wall with notches, a gate, and a flag on a stick. */
export function castle(tone, rand) {
  const m = new Mesh(), look = (k = 1) => (p) => ({ c: dim(tone, k * (1 + noise(p[0] * 9, p[1] * 9, p[2] * 9) * .12)), gloss: .12 })
  const tower = (x, z, r, h) => { m.place(turned([[0, 0], [r * 1.25, 0], [r * 1.1, .05], [r, h * .5], [r * .95, h * .8], [r * 1.12, h * .84], [r * 1.1, h], [r * .5, h], [0, h]], 12, { c: dim(tone, .97), gloss: .12 }), [x, 0, z]); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; m.place(block(r * .46, .07, r * .46, .016, { c: tone, gloss: .12 }, [1, 1, 1], false, { light: true, skip: ['-y'] }), [x + Math.cos(a) * r * .86, h + .025, z + Math.sin(a) * r * .86], -a) } }
  for (const [x, z] of [[-.34, -.3], [.34, -.3], [-.34, .3], [.34, .3]]) tower(x, z, .135, .4 + rand() * .06); tower(0, -.05, .2, .68)
  for (const [x, z, a] of [[0, .3, 0], [0, -.3, 0], [.34, 0, TAU / 4], [-.34, 0, TAU / 4]]) { m.place(block(.5, .3, .1, .02, look(), [2, 1, 1], false, { light: true, skip: ['-y'] }), [x, .2, z], a); for (const k of [-.13, 0, .13]) m.place(block(.075, .06, .1, .014, look(), [1, 1, 1], false, { light: true, skip: ['-y'] }), [x + Math.cos(a) * k, .37, z - Math.sin(a) * k], a) }
  m.place(turned([[0, 0], [.07, 0], [.07, .02], [0, .022]], 12, { c: dim(tone, .3), gloss: .1 }), [0, .2, .352], 0, 1, TAU / 4); m.place(block(.14, .12, .02, .006, { c: dim(tone, .3), gloss: .1 }, [1, 1, 1], false, { light: true }), [0, .14, .352])
  m.add(tube([[0, .66, -.05], [.01, 1.02, -.05]], .013, 4, wood('#a87442', 1))); for (const f of [false, true]) m.skin(4, 2, (u, v) => [.01 + u * .26, 1 - v * .17 + (v - .5) * u * .12, -.05 + .03 * Math.sin(u * 6) * u + (f ? -.006 : .006)], { flip: !f, look: () => clay('#e4472f', .2) })
  return m
}
export function driftwood(rand, long) { const m = new Mesh(), c = '#a08a72', w = wood(c, 0, 3), pts = Array.from({ length: 7 }, (_, i) => [(i / 6 - .5) * long, .1 + .04 * Math.sin(i * 2), .08 * Math.sin(i * 1.3)]); m.add(tube(smoothWay(pts, 3), (t) => .1 * (1 - .45 * t) * (1 + .08 * Math.sin(t * 23)), 9, w)); m.add(tube(smoothWay([pts[2], [pts[2][0] + .18, .24, .18], [pts[2][0] + .34, .36, .2]], 4), (t) => .055 * (1 - .55 * t), 7, w)); m.add(tube(smoothWay([pts[4], [pts[4][0] + .1, .2, -.16], [pts[4][0] + .24, .22, -.3]], 4), (t) => .045 * (1 - .5 * t), 7, w)); return m }
export function rock(r, seed, tint = '#8b8f98') { const c = linear(tint), f = (p) => Math.hypot(p[0] / r, p[1] / (r * .62), p[2] / (r * .82)) * r - r + noise(p[0] * 2.2 / r + seed, p[1] * 2.2 / r, p[2] * 2.2 / r) * r * .28; return skin(f, [-r * 1.4, -r * .3, -r * 1.3, r * 1.4, r, r * 1.3], r * .22, (p) => ({ c: mixed(dim(c, .7), c, Math.min(Math.max(p[1] / r * 1.6, 0), 1)), gloss: .4 })) }