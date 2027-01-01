/**
 * The twelve club emblems, as relief pressed out of the clay. Our own drawings: none of them follows a real crest.
 * One picture, 4 columns and 3 rows in the order of EMBLEMS in src/scene/emblems.ts.
 * Red and green: slope. Blue: 1 on the emblem, 0 beside it. Run: node art/emblems.mjs
 */
import { fileURLToPath } from 'node:url'
import { slopes, webp } from './lib/image.mjs'
import { noise } from './lib/noise.mjs'
import { blob, both, circle, curve, cut, grow, join, oval, polygon, ring, stroke } from './lib/sdf2.mjs'

const S = 320, COLS = 4, ROWS = 3, TAU = Math.PI * 2
const round = (n, f, from = 0) => Array.from({ length: n }, (_, i) => f((i / n) * TAU + from, i))
const ray = (a, from, to, r0, r1 = r0) => stroke([[Math.cos(a) * from, Math.sin(a) * from, r0], [Math.cos(a) * to, Math.sin(a) * to, r1]])
const box = (x0, y0, x1, y1) => polygon([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])

/** Coordinates: -1 to 1, y points down. Each entry is a list of pieces of clay that lie on each other, and grooves cut into them. */
const DRAW = {
  lizard: () => {
    const toes = (x, y, a) => join(...[-.75, 0, .75].map((t) => stroke([[x, y, .05], [x + Math.cos(a + t) * .17, y + Math.sin(a + t) * .17, .05]])))
    const leg = (p, a) => join(curve(p), toes(p.at(-1)[0], p.at(-1)[1], a))
    const body = curve([[.2, -.62, .1], [.12, -.42, .13], [.0, -.16, .2], [-.04, .14, .19], [.06, .4, .13], [.3, .6, .09], [.56, .56, .065], [.62, .32, .05], [.46, .24, .035]])
    const head = blob([[.25, -.95], [.42, -.82], [.42, -.62], [.26, -.5], [.08, -.58], [.05, -.78]])
    return [[join(leg([[.05, -.26, .08], [.36, -.2, .07], [.5, -.4, .06]], -1.2), leg([[-.06, -.24, .08], [-.38, -.34, .07], [-.52, -.58, .06]], -2), leg([[.02, .22, .08], [.36, .12, .07], [.6, .02, .06]], -.2), leg([[-.06, .24, .08], [-.36, .3, .07], [-.52, .54, .06]], 2.1))],
      [join(body, head), circle(.34, -.72, .045), circle(.15, -.76, .045), ...[-.2, .02, .24].map((y, i) => circle([.02, -.03, -.01][i], y, .055))]]
  },
  lion: () => {
    // The mane is one mass with soft tufts. The face stays in the colour of the dish, so that it reads from far away.
    const mane = blob(round(18, (a, i) => { const k = (i % 2 ? .99 : .8) * (1 + .06 * Math.sin(a)); return [Math.cos(a) * k * .96, Math.sin(a) * k] }, -Math.PI / 2 + TAU / 36), 6)
    const face = blob([[0, -.48], [.34, -.44], [.52, -.14], [.46, .2], [.28, .5], [0, .6], [-.28, .5], [-.46, .2], [-.52, -.14], [-.34, -.44]]), pale = (f) => Object.assign(f, { pale: true })
    return [[mane, ...round(9, (a) => ray(a, .62, .84, .03, .012), -Math.PI / 2)], [pale(join(circle(-.42, -.44, .17), circle(.46, -.48, .19)))], [join(circle(-.46, -.5, .1), circle(.46, -.5, .1))], [pale(face)],
      [join(oval(-.22, -.1, .1, .12), oval(.22, -.1, .1, .12))], [blob([[-.2, .1], [0, .05], [.2, .1], [.1, .26], [0, .3], [-.1, .26]])],
      [join(curve([[0, .26, .036], [-.06, .42, .04], [-.24, .4, .03]]), curve([[0, .26, .036], [.06, .42, .04], [.24, .4, .03]]))]]
  },
  arrow: () => {
    const turn = (f) => (x, y) => f((x - y) * .7071, (x + y) * .7071)
    return [[turn(stroke([[-.72, 0, .075], [.5, 0, .075]]))], [turn(polygon([[1, 0], [.4, -.36], [.53, 0], [.4, .36]]))],
      [turn(polygon([[-.98, -.3], [-.66, -.3], [-.3, -.02], [-.3, .02], [-.66, .3], [-.98, .3], [-.74, 0]])), turn(stroke([[-.95, 0, .025], [-.3, 0, .025]])), ...[-.84, -.66, -.5].flatMap((x) => [turn(stroke([[x, -.28, .022], [x + .24, -.02, .022]])), turn(stroke([[x, .28, .022], [x + .24, .02, .022]]))])]]
  },
  umbrella: () => {
    const dome = cut(both(circle(0, -.02, .88), box(-1, -1, 1, .06)), ...[-.66, -.22, .22, .66].map((x) => circle(x, .09, .225)))
    return [[join(curve([[0, -.1, .06], [0, .5, .06], [.05, .74, .065], [.22, .82, .065], [.36, .68, .065]]), stroke([[0, -.85, .06], [0, -.98, .05]]))],
      [dome, curve([[0, -.86, .022], [-.27, -.5, .024], [-.44, -.06, .026]]), curve([[0, -.86, .022], [.27, -.5, .024], [.44, -.06, .026]]), stroke([[0, -.86, .022], [0, -.06, .026]])]]
  },
  shipwheel: () => [[join(...round(8, (a) => join(ray(a, .1, .7, .055), stroke([[Math.cos(a) * .74, Math.sin(a) * .74, .05], [Math.cos(a) * .84, Math.sin(a) * .84, .085], [Math.cos(a) * .94, Math.sin(a) * .94, .06]])), TAU / 16))],
    [ring(0, 0, .58, .115), ...round(8, (a) => circle(Math.cos(a) * .58, Math.sin(a) * .58, .032))], [circle(0, 0, .2), circle(0, 0, .07)]],
  clock: () => [[join(circle(-.52, -.74, .22), circle(.52, -.74, .22), stroke([[-.4, .6, .07], [-.6, .9, .08]]), stroke([[.4, .6, .07], [.6, .9, .08]]))], [ring(0, .06, .67, .115)],
    [join(...round(12, (a, i) => ray(a, i % 3 ? .47 : .4, .5, i % 3 ? .018 : .035)).map((f) => (x, y) => f(x, y - .06)))], [join(stroke([[0, .06, .055], [0, -.3, .05]]), stroke([[0, .06, .055], [.26, .2, .05]]), circle(0, .06, .09))]],
  pretzel: () => {
    const w = .125
    return [[curve([[.02, .2, w], [-.3, .5, w], [-.5, .66, w * .9]])], [curve([[-.02, .2, w], [.3, .5, w], [.5, .66, w * .9]])],
      [curve([[.02, .2, w], [.22, -.02, w], [.18, -.3, w], [.42, -.62, w * 1.1], [.78, -.44, w * 1.15], [.84, .1, w * 1.2], [.52, .58, w * 1.25], [0, .76, w * 1.3], [-.52, .58, w * 1.25], [-.84, .1, w * 1.2], [-.78, -.44, w * 1.15], [-.42, -.62, w * 1.1], [-.18, -.3, w], [-.22, -.02, w], [-.02, .2, w]]), ...[[-.5, .62], [-.18, .78], [.2, .75], [.55, .58], [.84, .2], [-.84, .2], [.72, -.46], [-.7, -.5]].map(([x, y], i) => oval(x, y, .045, .028, i))]]
  },
  bolt: () => [[grow(polygon([[.3, -.9], [-.5, .1], [-.06, .12], [-.3, .9], [.52, -.18], [.06, -.2]]), .05)]],
  balloon: () => {
    const bag = blob([[0, -.95], [.46, -.82], [.68, -.42], [.54, .02], [.2, .36], [-.2, .36], [-.54, .02], [-.68, -.42], [-.46, -.82]])
    return [[join(stroke([[-.16, .36, .025], [-.13, .66, .025]]), stroke([[.16, .36, .025], [.13, .66, .025]]))],
      [bag, curve([[0, -.94, .02], [-.3, -.45, .028], [-.1, .34, .02]]), curve([[0, -.94, .02], [.3, -.45, .028], [.1, .34, .02]]), curve([[-.62, -.2, .026], [0, -.02, .03], [.62, -.2, .026]])],
      [blob([[-.2, .64], [0, .62], [.2, .64], [.17, .9], [0, .94], [-.17, .9]]), stroke([[-.16, .76, .018], [.16, .76, .018]])]]
  },
  zebra: () => {
    const head = blob([[-.02, -.72], [.2, -.6], [.34, -.3], [.52, .06], [.72, .34], [.7, .6], [.46, .7], [.22, .56], [.02, .32], [-.06, .36], [-.06, .66], [-.02, .95], [-.66, .95], [-.66, .4], [-.56, -.16], [-.32, -.56]])
    const mane = join(...[[-.1, -.78], [-.33, -.66], [-.52, -.44], [-.65, -.16], [-.74, .14], [-.78, .44], [-.8, .74]].map(([x, y], i) => oval(x, y, .17, .11, -.9 + i * .14 + Math.PI)))
    const line = (...p) => curve(p.map(([x, y], i) => [x, y, i === p.length - 1 ? .016 : .042]))
    return [[mane], [blob([[-.02, -.98], [.14, -.82], [.14, -.56], [-.06, -.56], [-.1, -.8]])],
      [head, circle(.2, -.2, .065), oval(.6, .42, .04, .055, .5), curve([[.68, .58, .02], [.48, .56, .022], [.36, .48, .018]]), line([-.46, -.36], [-.2, -.3], [-.04, -.12]), line([-.58, -.04], [-.3, -.02], [-.12, .12]), line([-.62, .28], [-.36, .26], [-.2, .38]), line([-.64, .6], [-.4, .56], [-.18, .68]), line([.34, -.02], [.24, .1], [.12, .16]), line([.1, -.52], [.0, -.42], [-.1, -.42])]]
  },
  moon: () => {
    const star = (x, y, r) => polygon(round(10, (a, i) => [x + Math.cos(a) * (i % 2 ? r * .46 : r), y + Math.sin(a) * (i % 2 ? r * .46 : r)], -Math.PI / 2))
    return [[cut(circle(-.1, 0, .86), circle(.28, -.14, .68)), circle(-.66, .1, .06), circle(-.46, .5, .085), circle(-.62, -.28, .04)], [grow(star(.44, -.2, .36), .03)]]
  },
  flame: () => [[blob([[.06, -.98], [.18, -.62], [.5, -.3], [.66, .16], [.52, .62], [.16, .9], [-.2, .9], [-.54, .62], [-.66, .2], [-.5, -.18], [-.32, -.02], [-.24, -.34], [-.1, -.64]])],
    [cut(blob([[.04, -.28], [.26, .1], [.34, .42], [.2, .72], [0, .8], [-.22, .7], [-.32, .42], [-.14, .22]]), circle(9, 9, 1)), circle(9, 9, .1)]],
}

const W = S * COLS, H = S * ROWS, height = new Float32Array(W * H), mask = new Float32Array(W * H)
Object.values(DRAW).forEach((draw, k) => {
  const layers = draw(), X = (k % COLS) * S, Y = Math.floor(k / COLS) * S
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    // The emblem fills 86% of its field. A slight wobble keeps the edges made by hand.
    let x = ((i + .5) / S * 2 - 1) / .86, y = ((j + .5) / S * 2 - 1) / .86
    const r = Math.hypot(x, y); x += noise(x * 3, y * 3, k) * .012; y += noise(x * 3, y * 3, k + 50) * .012
    let h = 0, m = 0
    for (const [shape, ...grooves] of layers) {
      const d = -shape(x, y)
      // Round shoulders and a nearly flat top, like clay that was rolled and pressed on.
      const up = (t) => Math.sqrt(1 - (1 - Math.min(Math.max(t, 0), 1)) ** 2)
      if (d > -.03) { const top = h * .55 + .07 * up(d / .13); if (d > 0) h = Math.max(h, top); else h -= .012 * (1 + d / .03) }
      // A dark seam where one piece lies on another.
      const on = Math.min(Math.max(d / .022 + .5, 0), 1)
      if (shape.pale) m = Math.min(m, 1 - on)
      else if (h > 0 && m > .5 && Math.abs(d + .012) < .03) m = Math.min(m, .3 + .7 * Math.abs(d + .012) / .03)
      else m = Math.max(m, on)
      for (const g of grooves) { const e = -g(x, y); if (e > -.02) { h -= .05 * up((e + .02) / .06); m = Math.min(m, 1 - .8 * Math.min(Math.max(e / .02 + .5, 0), 1)) } }
    }
    if (r > 1.12) m = h = 0
    height[(Y + j) * W + X + i] = h; mask[(Y + j) * W + X + i] = m
  }
})
webp(fileURLToPath(new URL('../public/textures/emblems.webp', import.meta.url)), slopes(height, W, H, { strength: S * .43 * .55, wrap: false, blue: mask }), W, H, ['-q', '90', '-sharp_yuv', '-m', '6'])
