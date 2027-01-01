/** Things of the beach. Sizes in squares of a board, each with its foot at y 0. */
import { add, ball, block, brass, clay, dim, egg, limb, linear, melt, Mesh, mixed, noise, skin, smoothWay, sphere, TAU, tube, turned, wood } from './lib/things.mjs'

/** One feather leaf of a palm: a rib with narrow leaves on both sides that hang down. */
function frond(long, drop, rand) {
  const m = new Mesh(), green = linear('#5f8f35'), pale = linear('#9dbb4c'), rib = (t) => [long * (t - .12 * t * t), .5 * long * .55 * Math.sin(t * 2.1) * .6 - drop * t * t, 0], n = 12
  m.add(tube([0, .2, .4, .6, .8, 1].map(rib), (t) => .045 * (1 - t * .8), 5, { c: linear('#a9b45a'), gloss: .5 }))
  for (let i = 1; i < n; i++) for (const s of [-1, 1]) {
    const t = i / n, a = rib(t), l = long * .42 * Math.sin(Math.PI * Math.min(t * .86 + .12, 1)) * (.9 + rand() * .2), sweep = .5 + t * .7, tint = mixed(green, pale, rand() * .8), w = .066
    for (const flip of [false, true]) m.skin(3, 1, (u, v) => { const k = Math.sin(Math.PI * Math.min(u * .9 + .12, 1)) * w * (v - .5) * 2; return [a[0] + Math.cos(sweep) * 0 + l * u * .55 * sweep + k, a[1] - l * .42 * u * u - .02 * Math.abs(v - .5) + (flip ? -.004 : 0), a[2] + s * l * u * .86] }, { flip: (s > 0) === flip, look: (u) => ({ c: mixed(tint, dim(tint, .7), 1 - u), gloss: .6 }) })
  }
  return m
}
export function palm(rand, tall = 4.6) {
  const m = new Mesh(), lean = (t) => [-.55 * t * t, tall * t, .25 * t * t], rings = 16, bark = [linear('#a5825a'), linear('#8b6a46')]
  m.add(tube(Array.from({ length: rings * 2 + 1 }, (_, i) => lean(i / rings / 2)), (t) => (.2 - .07 * t + .09 * Math.exp(-t * 14)) * (1 + .1 * Math.sin(t * rings * TAU)), 8, (t) => ({ c: mixed(bark[0], bark[1], .5 + .5 * Math.sin(t * rings * TAU)), gloss: .3 })))
  const top = lean(1)
  for (let i = 0; i < 7; i++) m.place(frond(2.35 + rand() * .5, .75 + rand() * .7, rand), [top[0], top[1], top[2]], i / 7 * TAU + rand() * .3)
  for (let i = 0; i < 3; i++) m.place(ball(.17, 7, clay('#8a5a32', .5)), [top[0] + Math.cos(i * 2.1) * .2, top[1] - .18, top[2] + Math.sin(i * 2.1) * .2])
  return m
}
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
export function gull() {
  const white = linear('#f5efe2'), grey = linear('#9aa4ad'), dark = linear('#3a3a42'), beak = linear('#eda02c')
  const body = melt(.06, egg([0, .27, 0], [.25, .13, .135]), limb([[.17, .3, 0, .08], [.24, .42, 0, .066]])), head = egg([.26, .47, 0], [.09, .078, .075]), tail = limb([[-.2, .28, 0, .06], [-.4, .3, 0, .025]]), bill = limb([[.33, .46, 0, .026], [.44, .435, 0, .012]]), wing = (s) => egg([-.06, .31, s * .1], [.25, .09, .05])
  const all = melt(.03, body, head, tail)
  const m = skin((p) => Math.min(all(p), bill(p), wing(1)(p), wing(-1)(p)), [-.45, .1, -.2, .5, .6, .2], .032, (p) => ({ c: bill(p) < .006 ? beak : Math.min(wing(1)(p), wing(-1)(p)) < .006 && p[0] < .14 ? (p[0] < -.2 ? dark : grey) : Math.hypot(p[0] - .29, p[1] - .49, Math.abs(p[2]) - .062) < .024 ? dark : p[0] < -.34 ? dark : white, gloss: .4 }))
  for (const s of [-1, 1]) { m.add(tube([[.02, .18, s * .05], [.03, .08, s * .055], [.02, 0, s * .055]], .012, 4, { c: beak, gloss: .4 })); m.add(tube([[.02, .01, s * .055], [.09, .008, s * .08]], .012, 4, { c: beak, gloss: .4 })) }
  return m
}
export function crab() {
  const red = linear('#dd4f2e'), pale = linear('#f0a070'), ink = linear('#2a2026'), shell = egg([0, .13, 0], [.2, .085, .15]), m = skin(shell, [-.26, 0, -.2, .26, .26, .2], .03, (p) => ({ c: p[1] < .11 ? pale : red, gloss: .6 }))
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) { const z = -.08 + i * .07; m.add(tube([[s * .15, .12, z], [s * .28, .17, z * 1.5], [s * .36, .01, z * 2]], (t) => .024 - t * .012, 5, { c: red, gloss: .5 })) }
    m.add(tube([[s * .15, .13, .08], [s * .27, .15, .18], [s * .23, .17, .27]], .03, 6, { c: red, gloss: .5 }))
    for (const k of [-1, 1]) m.add(tube([[s * .23, .17, .27], [s * .23 + k * .06, .19, .33], [s * .23 + k * .03, .19, .41]], (t) => .038 - t * .026, 6, { c: mixed(red, pale, .2), gloss: .5 }))
    m.add(tube([[s * .06, .19, .1], [s * .065, .27, .13]], .014, 4, { c: red, gloss: .5 })); m.place(ball(.034, 5, { c: linear('#f7f0e0'), gloss: 1 }), [s * .065, .285, .135]); m.place(ball(.018, 4, { c: ink, gloss: 1 }), [s * .065, .295, .16])
  }
  return m
}
export function starfish(tint, r = .24) {
  const arms = Array.from({ length: 5 }, (_, i) => { const a = i / 5 * TAU + .3; return limb([[0, .035, 0, .068], [Math.cos(a) * r * .55, .03, Math.sin(a) * r * .55, .045], [Math.cos(a + .12) * r, .02, Math.sin(a + .12) * r, .018]]) }), c = linear(tint), p2 = linear('#f8dcae')
  return skin(melt(.05, ...arms), [-r - .06, -.02, -r - .06, r + .06, .13, r + .06], .032, (p) => { const a = Math.atan2(p[2], p[0]) - .3, off = Math.abs(((a / TAU * 5 + .5) % 1 + 1) % 1 - .5); return { c: off < .06 && p[1] > .05 ? p2 : c, gloss: .45 } })
}
export function shell(tint, r = .13) {
  const c = linear(tint), pale = linear('#fbeed8'); return new Mesh().skin(18, 3, (u, v) => { const a = (u - .5) * 2.5, R = r * v * (1 + .07 * Math.cos(u * 9 * TAU)) * (1 - .1 * Math.abs(u - .5)); return [Math.sin(a) * R, .012 + r * .5 * Math.sin(v * Math.PI * .8) * (1 + .12 * Math.cos(u * 9 * TAU)) * Math.cos(a * .6), Math.cos(a) * R - r * .4] }, { flip: false, look: (u, v) => ({ c: mixed(c, pale, .5 + .5 * Math.cos(u * 9 * TAU)), gloss: .6 }) })
}
/** Two boards to ride the waves, pressed into the sand on their tails. */
export function surfboard(a, b, long = 2) {
  const m = new Mesh(), A = linear(a), B = linear(b), C = linear('#f8f0dc'), w = (t) => .27 * Math.sin(Math.PI * Math.min(Math.max(t * .88 + .1, 0), 1)) ** .62
  for (const s of [1, -1]) m.skin(10, 20, (u, v) => { const x = (u * 2 - 1), W = w(v); return [x * W, v * long - .15, s * .05 * Math.sqrt(Math.max(1 - x * x, 0)) + .2 * (v - .5) ** 2] }, { seams: true, flip: s > 0, look: (u, v) => { const x = Math.abs(u * 2 - 1); return { c: x < .12 ? B : v > .68 && v < .74 || v > .78 && v < .81 ? B : v > .5 || v < .2 ? A : C, gloss: .9 } } })
  return m
}
export function bucket(tint, sandy) {
  const m = new Mesh(), c = clay(tint, .8); m.add(turned([[0, 0], [.15, 0], [.16, .02], [.2, .3], [.225, .31], [.225, .345], [.2, .35], [.19, .3]], 18, c)); m.add(turned([[.2, .33], [.17, .37], [.12, .4], [.06, .42], [0, .425]], 14, { c: sandy, gloss: .15 }))
  m.add(tube(smoothWay([[-.215, .32, 0], [-.2, .42, .14], [0, .4, .3], [.2, .42, .14], [.215, .32, 0]], 4), .014, 5, brass())); return m
}
export function spade(tint) { const m = new Mesh(); m.add(tube([[0, .04, 0], [.3, .07, 0], [.55, .1, 0]], .026, 6, wood('#c08a52', 0))); m.add(tube([[.55, .1, -.08], [.56, .1, 0], [.55, .1, .08]], .03, 6, clay(tint, .7))); m.skin(8, 6, (u, v) => { const t = u, W = .12 * Math.sin(Math.PI * Math.min(.25 + t * .6, .9)) ** .5; return [-.34 * t + .02, .09 - .03 * t + .07 * (v * 2 - 1) ** 2, (v * 2 - 1) * W] }, { flip: false, look: () => clay(tint, .75) }); return m }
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
export function flipflop(tint, strap) { const m = new Mesh(), W = (t) => .095 * (1 + .18 * Math.sin(t * 5 - .6)); const outline = Array.from({ length: 21 }, (_, i) => { const a = i / 20 * TAU; return [Math.cos(a) * .24, Math.sin(a) * W(Math.cos(a) * .5 + .5) * (1 + .1 * Math.cos(a))] }); m.skin(20, 4, (u, v) => { const k = (((u * 20) % 20) + 20) % 20, i = Math.floor(k), f = k - i, a = outline[i], b = outline[i + 1], r = [1, 1.04, 1, .93, 0][0] && [1, 1.03, 1, .9, 0], q = Math.min(Math.max(v, 0), 1) * 4, j = Math.min(Math.floor(q), 3), R = r[j] + (r[j + 1] - r[j]) * (q - j), y = [0, .025, .055, .062, .058]; return [(a[0] + (b[0] - a[0]) * f) * R, y[j] + (y[j + 1] - y[j]) * (q - j), (a[1] + (b[1] - a[1]) * f) * R] }, { look: (_u, v) => ({ c: v > .6 ? linear(tint) : dim(linear(tint), .75), gloss: .4 }) }); for (const s of [-1, 1]) m.add(tube(smoothWay([[.13, .06, 0], [.07, .12, s * .05], [-.03, .065, s * .09]], 4), .016, 5, clay(strap, .5))); return m }
export function driftwood(rand, long) { const m = new Mesh(), c = '#a08a72', w = wood(c, 0, 3), pts = Array.from({ length: 7 }, (_, i) => [(i / 6 - .5) * long, .1 + .04 * Math.sin(i * 2), .08 * Math.sin(i * 1.3)]); m.add(tube(smoothWay(pts, 3), (t) => .1 * (1 - .45 * t) * (1 + .08 * Math.sin(t * 23)), 9, w)); m.add(tube(smoothWay([pts[2], [pts[2][0] + .18, .24, .18], [pts[2][0] + .34, .36, .2]], 4), (t) => .055 * (1 - .55 * t), 7, w)); m.add(tube(smoothWay([pts[4], [pts[4][0] + .1, .2, -.16], [pts[4][0] + .24, .22, -.3]], 4), (t) => .045 * (1 - .5 * t), 7, w)); return m }
export function rock(r, seed, tint = '#8b8f98') { const c = linear(tint), f = (p) => Math.hypot(p[0] / r, p[1] / (r * .62), p[2] / (r * .82)) * r - r + noise(p[0] * 2.2 / r + seed, p[1] * 2.2 / r, p[2] * 2.2 / r) * r * .28; return skin(f, [-r * 1.4, -r * .3, -r * 1.3, r * 1.4, r, r * 1.3], r * .22, (p) => ({ c: mixed(dim(c, .7), c, Math.min(Math.max(p[1] / r * 1.6, 0), 1)), gloss: .4 })) }
export function ring(a, b, r = .36) { const m = new Mesh(), A = linear(a), B = linear(b); return m.skin(32, 10, (u, v) => { const q = u * TAU, w = v * TAU, R = r + Math.cos(w) * r * .33; return [Math.cos(q) * R, .1 + Math.sin(w) * r * .33, Math.sin(q) * R] }, { seams: true, look: (u) => ({ c: Math.floor(u * 8) % 2 ? A : B, gloss: .9 }) }) }
export function cooler() { const m = new Mesh(); m.place(block(.62, .34, .4, .05, clay('#2f8fa3', .7), [1, 1, 1]), [0, .17, 0]); m.place(block(.66, .1, .44, .04, clay('#f3ead6', .7), [1, 1, 1]), [0, .38, 0]); m.add(tube(smoothWay([[-.34, .3, 0], [-.3, .5, .02], [0, .54, .03], [.3, .5, .02], [.34, .3, 0]], 3), .022, 5, clay('#f3ead6'))); m.place(ball(.03, 4, brass(), .6), [0, .32, .21]); return m }
