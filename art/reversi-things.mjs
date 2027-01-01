/** Things of the winter. Sizes in squares of a board, each with its foot at y 0. */
import { ball, block, brass, clay, dim, egg, limb, linear, melt, Mesh, mixed, skin, smoothWay, steel, TAU, tube, turned, wood } from './lib/things.mjs'

export const SNOW = linear('#c9d3e2'), BLUE = linear('#9db0cc')
export const snowy = (k = 1) => ({ c: dim(SNOW, k), gloss: .5 })
/** A fir of thick clay skirts, each with its own load of snow. */
export function fir(tall, rand, n = 5) {
  const m = new Mesh(), green = linear('#2c5a43'), dark = linear('#1a3a34'); m.add(turned([[0, 0], [.15, 0], [.12, .5], [0, .5]], 8, clay('#6b4a33', .3)))
  for (let i = 0; i < n; i++) {
    const t = i / n, r = tall * .31 * (1 - t * .82), y = tall * (.13 + .78 * t), h = tall * .27 * (1 - t * .35), turn = rand() * 6, lobes = 7 - (i >> 1), sides = lobes * 3, wave = (a) => 1 + .13 * Math.cos(a * lobes + turn)
    // Snow on the upper part, a wavy line, then green clay, and a dark closed underside.
    const line = (a) => .7 + .09 * Math.cos(a * lobes + turn) + .06 * Math.sin(a * 2 + i * 2), rows = [0, .3, .52, 0, 0, 1, 1.02]
    m.skin(sides, 6, (u, v) => { const a = u * TAU, k = Math.round(v * 6), L = line(a), t = k < 3 ? rows[k] : k === 3 ? L - .02 : k === 4 ? L + .02 : 1, R = k === 6 ? r * .25 : r * t ** .85 * (1 + (wave(a) - 1) * t), up = k > 0 && k < 4 ? .05 * tall * .32 * Math.sqrt(1 - (t / L) ** 4) + .012 : 0; return [Math.cos(a) * R, y + h * (1 - t) + up - .07 * r * Math.cos(a * lobes + turn) * t + (k === 6 ? h * .12 : 0), Math.sin(a) * R] }, { flip: true, seams: true, look: (_u, v) => (v < .5 ? snowy() : v < .8 ? { c: green, gloss: .35 } : { c: dark, gloss: .2, sky: .4 }) })
  }
  m.place(ball(tall * .035, 5, snowy()), [0, tall * (.13 + .78 * (n - 1) / n + .27 * (1 - .35 * (n - 1) / n)) + .01, 0]); return m
}
/** The club house with thick snow on its roof. Its front looks toward positive z. */
export function house(H, panes, rand) {
  const m = new Mesh(), w = H.x1 - H.x0, d = H.front - H.back, cx = (H.x0 + H.x1) / 2, rows = 7, h = H.wall / rows, tones = ['#8a4f38', '#7d4632', '#955a40']
  for (let i = 0; i < rows; i++) m.place(block(w + .1 * (i % 2), h + .02, .26, .08, wood(tones[i % 3], 0, i), [9, 1, 1], false, { light: true, skip: ['-y'] }), [cx, h * (i + .5), H.front - .12])
  for (const x of [H.x0 + .02, H.x1 - .02]) m.place(block(.24, H.wall, d, .04, wood('#7d4632', 2), [1, 3, 5], false, { light: true }), [x, H.wall / 2, H.back + d / 2])
  m.place(block(w - .3, .2, d - .3, .01, clay('#4b3428'), [1, 1, 1], false, { light: true }), [cx, H.wall - .3, H.back + d / 2])
  const frame = clay('#efe6d2', .45)
  for (const [x, a, y, b] of panes) { const z = H.front + .04; for (const s of [-1, 1]) { m.place(block(.07, b * 2 + .14, .09, .02, frame, [1, 2, 1], false, { light: true }), [x + s * (a + .03), y, z]); m.place(block(a * 2 + .2, .07, .1, .02, frame, [2, 1, 1], false, { light: true }), [x, y + s * (b + .03), z + (s < 0 ? .03 : 0)]); m.place(block(.2, b * 2 + .1, .05, .018, clay('#3f7f86', .5), [1, 3, 1], false, { light: true }), [x + s * (a + .19), y, z]) } m.place(block(.035, b * 2, .05, .01, frame, [1, 2, 1], false, { light: true }), [x, y, z]); m.place(block(a * 2, .035, .05, .01, frame, [1, 1, 1], false, { light: true }), [x, y, z]); m.place(block(a * 2 + .3, .09, .15, .04, snowy(), [5, 1, 1], false, { light: true }), [x, y - b - .0, z + .09]) }
  // The door, between the windows, with a brass handle and a ball above it.
  { const x = -6.72; m.place(block(.56, 1.06, .08, .03, wood('#3c6f77', 1), [3, 3, 1], false, { light: true }), [x, .53, H.front + .04]); m.place(ball(.04, 4, brass()), [x + .18, .52, H.front + .12]); m.place(block(.74, .08, .3, .03, snowy(), [4, 1, 1], false, { light: true }), [x, 1.14, H.front + .16]) }
  // The roof: its ridge runs along the front. The snow is thick, wavy and hangs over the edge.
  const slope = (t) => H.ridge + (H.wall - .02 - H.ridge) * Math.abs(t), deep = d / 2 + .17, mid = H.back + d / 2
  m.skin(3, 4, (u, v) => { const t = v * 2 - 1; return [H.x0 - .25 + u * (w + .5), slope(t) - .02, mid + t * deep] }, { flip: false, look: () => clay('#5a3a2b') })
  const x0 = H.x0 - .34, W = w + .68
  m.skin(18, 14, (u, v) => { const t = Math.min(Math.max(v * 1.16 - .08, 0), 1) * 2 - 1, e = Math.min(u, 1 - u), x = x0 + u * W, hang = t > .9 ? .07 * Math.sin(x * 5.1) + .04 * Math.sin(x * 11) : 0, thick = .26 * Math.sqrt(1 - Math.max(0, 1 - e / .05) ** 2) * (v < .07 || v > .93 ? 0 : 1) * (1 + .18 * Math.sin(x * 2.3 + t * 2) + .1 * Math.sin(x * 4.7 - t * 5)); return [x, slope(t) * (1 - .035 * Math.exp(-t * t * 60)) + thick - (v > .93 ? .05 + hang : 0), mid + t * (deep + .06 + (v > .93 ? hang : 0))] }, { look: () => snowy() })
  for (let i = 0; i < 9; i++) { const x = H.x0 + .1 + i * w / 8.6 + rand() * .12, l = .12 + rand() * .2; m.add(tube([[x, H.wall - .02, H.front + .15], [x, H.wall - .02 - l * .6, H.front + .16], [x, H.wall - .02 - l, H.front + .155]], (t) => .034 * (1 - t) + .003, 5, { c: linear('#d8ebf7'), gloss: 1 }, false)) }
  m.place(block(.5, .9, .5, .04, clay('#9a5a45', .25), [2, 3, 2], false, { light: true }), [-5.75, H.ridge + .1, mid + .55]); m.place(block(.62, .18, .62, .08, snowy(), [3, 1, 3], false, { light: true }), [-5.75, H.ridge + .6, mid + .55])
  return m
}
export function snowman() {
  const body = melt(.07, (p) => Math.hypot(p[0], (p[1] - .33) * 1.08, p[2]) - .39, (p) => Math.hypot(p[0], p[1] - .87, p[2]) - .285), head = (p) => Math.hypot(p[0], p[1] - 1.3, p[2]) - .225
  const m = skin(melt(.03, body, head), [-.5, -.05, -.5, .5, 1.6, .5], .07, () => snowy()), coal = clay('#25232a', .9)
  for (const s of [-1, 1]) m.place(ball(.032, 4, coal), [s * .085, 1.38, .195]); m.add(tube([[0, 1.31, .2], [.01, 1.3, .32], [.03, 1.27, .45]], (t) => .045 * (1 - t) + .006, 6, clay('#ea7a2c', .5)))
  for (let i = 0; i < 5; i++) { const a = (i - 2) * .32; m.place(ball(.018, 3, coal), [Math.sin(a) * .11, 1.235 - Math.cos(a) * .03 + .01, .21]) }
  for (let i = 0; i < 3; i++) m.place(ball(.03, 4, coal), [0, .98 - i * .17, .275 + i * .035])
  for (const s of [-1, 1]) { m.add(tube(smoothWay([[s * .22, .95, 0], [s * .48, 1.1, .05], [s * .68, 1.3, .06]], 3), (t) => .03 * (1 - t * .5), 5, wood('#6d4b34', 0))); m.add(tube([[s * .55, 1.17, .05], [s * .6, 1.16, .17]], .014, 4, wood('#6d4b34', 0))) }
  // A bucket for a hat.
  m.place(turned([[.2, 0], [.215, .01], [.205, .03], [.15, .3], [.14, .31], [0, .31]], 16, steel('#8f99a4')), [0, 1.46, -.02], 0, 1, -.1, .12); return m
}
export function sledge(long, tall) {
  const m = new Mesh(), w = .92, red = clay('#c23b32', .6)
  for (const s of [-1, 1]) { const x = s * (w / 2 - .1); m.add(tube(smoothWay([[x, .05, long / 2], [x, .035, 0], [x, .04, -long / 2 + .1], [x, .14, -long / 2 - .14], [x, .3, -long / 2 - .16], [x, .36, -long / 2 - .02]], 4), .035, 6, red)); for (const z of [-long * .3, long * .3]) m.add(tube([[x, .05, z], [x * .95, tall - .05, z]], .032, 5, red)) }
  for (let i = 0; i < 4; i++) m.place(block(w / 4 - .025, .065, long, .022, wood(['#a9713f', '#b98250', '#9a6337', '#b27a47'][i], 2, i), [1, 1, 8], true, { light: true, skip: ['-y'] }), [(i - 1.5) * w / 4, tall - .032, 0])
  m.add(tube(smoothWay([[-.34, .34, -long / 2 - .03], [-.2, .2, -long / 2 - .4], [0, .09, -long / 2 - .58], [.2, .2, -long / 2 - .4], [.34, .34, -long / 2 - .03]], 4), .016, 4, clay('#e9dcc0', .2))); return m
}
export function lantern() {
  const m = new Mesh(), dark = steel('#3b3f48'); m.add(turned([[0, 0], [.14, 0], [.145, .03], [.11, .055], [0, .055]], 12, dark)); for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU; m.add(tube([[Math.cos(a) * .11, .04, Math.sin(a) * .11], [Math.cos(a) * .1, .33, Math.sin(a) * .1]], .012, 4, dark, false)) }
  m.add(turned([[.15, .32], [.14, .35], [.07, .42], [.03, .45], [0, .455]], 12, dark)); m.add(turned([[.13, .365], [.1, .415], [.05, .47], [0, .485]], 10, snowy())); m.add(tube(Array.from({ length: 9 }, (_, i) => [Math.cos(i / 8 * Math.PI) * .07, .45 + Math.sin(i / 8 * Math.PI) * .1, 0]), .01, 4, brass(), false)); m.add(turned([[0, .05], [.045, .05], [.045, .17], [0, .18]], 8, clay('#f6e6bf', .6))); return m
}
export function robin() {
  const brown = linear('#7a5a44'), red = linear('#e0592b'), pale = linear('#ece0cf'), ink = linear('#1f1b20')
  const body = melt(.05, egg([0, .17, 0], [.15, .125, .12]), egg([.1, .28, 0], [.09, .085, .085])), tail = limb([[-.12, .18, 0, .035], [-.28, .22, 0, .016]]), bill = limb([[.18, .28, 0, .014], [.23, .275, 0, .004]])
  const m = skin((p) => Math.min(melt(.03, body, tail)(p), bill(p)), [-.32, .03, -.15, .26, .39, .15], .026, (p) => ({ c: bill(p) < .004 ? ink : Math.hypot(p[0] - .13, p[1] - .3, Math.abs(p[2]) - .075) < .02 ? ink : p[0] > .03 && p[1] < .33 && p[1] > .12 ? red : p[1] < .13 ? pale : brown, gloss: .4 }))
  for (const s of [-1, 1]) m.add(tube([[.02, .07, s * .04], [.03, 0, s * .045]], .008, 3, { c: ink, gloss: .4 }, false)); return m
}
export function shovel() { const m = new Mesh(); m.add(tube([[0, .2, 0], [.02, .8, 0], [0, 1.35, 0]], .032, 6, wood('#b98250', 1))); m.add(tube([[-.12, 1.36, 0], [0, 1.37, 0], [.12, 1.36, 0]], .034, 6, clay('#c23b32', .6))); for (const f of [false, true]) m.skin(6, 5, (u, v) => { const x = (u - .5) * .56, c = .09 * (1 - (u * 2 - 1) ** 2); return [x, .46 - v * .52, c * (1 - .3 * v) + (f ? -.02 : 0) - .03] }, { flip: f, look: () => ({ c: linear('#2f8a98'), gloss: .8 }) }); return m }
export function broom() { const m = new Mesh(); m.add(tube([[0, .1, 0], [.9, .12, .01], [1.7, .1, 0]], .034, 6, wood('#a9713f', 0))); for (let i = 0; i < 22; i++) { const a = (i / 22 - .5) * 1.1; m.add(tube([[.06, .1 + .05 * Math.sin(i * 7), a * .08], [-.22, .1 + .04 * Math.sin(i * 5), a * .28], [-.5 - .04 * Math.sin(i * 3), .05, a * .5]], (t) => .024 * (1 - t * .5), 4, clay(i % 2 ? '#c79a55' : '#a87c40', .2), false)) } m.add(tube([[.0, .1, -.07], [.02, .16, 0], [0, .1, .07]], .03, 5, clay('#c23b32', .4))); return m }
/** A wooden fence half under the snow. */
export function fence(n, rand) { const m = new Mesh(), w = wood('#8d6345', 1); for (let i = 0; i < n; i++) { const x = i * .42, t = .68 + rand() * .1; m.place(block(.17, t, .07, .025, w, [1, 2, 1], false, { light: true }), [x, t / 2, 0], 0, 1, (rand() - .5) * .08, (rand() - .5) * .06); m.place(ball(.11, 5, snowy(), .62), [x, t + .02, 0]) } for (const y of [.25, .52]) m.place(block((n - 1) * .42 + .3, .08, .05, .02, wood('#7f573b', 0), [6, 1, 1], false, { light: true }), [(n - 1) * .21, y, -.05]); m.place(block((n - 1) * .42 + .2, .05, .09, .024, snowy(), [8, 1, 1], false, { light: true }), [(n - 1) * .21, .585, -.05]); return m }
