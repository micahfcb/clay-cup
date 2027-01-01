/** The six clay players. Units: squares of the board. The base ends at FOOT, and the feet stand on it. */
import { turned } from '../../src/scene/mesh.ts'
import { FOOT } from '../../src/scene/grounds/chess/zones.ts'
import { carve, egg, limb, melt, sphere } from '../lib/sculpt.mjs'
import { soccerBall } from '../lib/things.mjs'
import { both, box, grow, loft, number, shift, turn, zoom } from './forms.mjs'
import { add, ball, face, hair, head, limbs, Mesh, none, tube } from './people.mjs'

const T = FOOT, TAU = Math.PI * 2
const B = (x, y0, y1, z0, z1 = -z0) => [-x, y0, Math.min(z0, z1), x, y1, Math.max(z0, z1)]
/** Place in the kit: across the body, and from hem to collar. */
const across = (half, low, high) => (p) => [p[0] / (2 * half) + .5, (p[1] - low) / (high - low)]
const around = (low, high) => (p) => [Math.atan2(p[2], p[0]) / TAU + .5, (p[1] - low) / (high - low)]
const balls = (at, r, yaw = 0) => { const pick = (dark) => (fine) => { const m = soccerBall(r, { c: [dark ? 0 : 1, 0, 0] }, { c: [dark ? 1 : 0, 0, 0] }, fine ? 2 : 1), out = new Mesh().place(m, at, yaw, 1, .4, .3); const idx = []; for (let i = 0; i < out.idx.length; i += 3) if (out.col[out.idx[i] * 3] === 1) idx.push(out.idx[i], out.idx[i + 1], out.idx[i + 2]); out.idx = idx; return out }; return [{ zone: 'ballLight', make: pick(false) }, { zone: 'ballDark', make: pick(true) }] }
/** Two legs in shorts, socks and boots. hip: [height, half distance, z]; feet: [[x, z, lift], [x, z, lift]]. */
function legs(hip, feet, { r = .052, knee = .5 } = {}) {
  const S = [1, -1].map((s, i) => { const h = [s * hip[1], hip[0], hip[2] ?? 0], f = [feet[i][0], T + .05 + (feet[i][2] ?? 0), feet[i][1]], k = [h[0] + (f[0] - h[0]) * knee, h[1] + (f[1] - h[1]) * knee, h[2] + (f[2] - h[2]) * knee - .015]; return { h, f, k } })
  return [
    { zone: 'plain', size: .012, box: B(.3, T, hip[0], -.25), f: melt(.01, ...S.map((l) => limbs([...l.h, r * .9], [...l.k, r * .8], [...l.f, r * .7]))) },
    { zone: 'sock', size: .012, box: B(.3, T, hip[0], -.25), f: melt(.01, ...S.map((l) => limbs([...l.k.map((v, i) => v + (l.f[i] - v) * .25), r * .98], [...l.f, r * .86]))) },
    { zone: 'boot', size: .012, box: B(.32, T - .01, T + .34, -.3), f: melt(.01, ...S.map((l) => melt(.03, egg([l.f[0], l.f[1] - .015, l.f[2] - .03], [.052, .045, .088]), egg([l.f[0], l.f[1], l.f[2] + .01], [.05, .055, .055])))) },
    { zone: 'shorts', size: .012, box: B(.3, hip[0] - .2, hip[0] + .09, -.2), f: melt(.035, egg([0, hip[0] + .02, hip[2] ?? 0], [hip[1] + .065, .06, .1]), ...S.map((l) => limbs([...l.h, r * 1.45], [...l.k.map((v, i) => l.h[i] + (v - l.h[i]) * .72), r * 1.52]))) },
  ]
}

export function pawn() {
  const H = [0, .655, -.05], R = .158, up = .1, skull = head(H, R, { up, jaw: .8 })
  const torso = loft([[.285, .1, .092, .01], [.34, .108, .1, .01], [.42, .104, .092, -.01], [.49, .088, .074, -.03], [.535, .045, .045, -.045]], .025)
  const shirt = melt(.03, torso, limbs([.085, .475, -.025, .047], [.15, .41, -.01, .049]), limbs([-.085, .475, -.025, .047], [-.15, .4, .0, .049]))
  return [
    ...legs([.27, .05, .01], [[.075, -.02], [-.075, .03]], { r: .046 }),
    { zone: 'shirt', f: shirt, box: B(.24, .25, .56, -.16), kit: across(.13, .28, .5) },
    { zone: 'plain', f: melt(.02, limbs([.14, .42, -.01, .034], [.235, .375, .01, .032], [.3, .29, .0, .034]), sphere([.305, .265, .0], .042)), box: [.1, .16, -.12, .37, .5, .1], size: .011 },
    { zone: 'plain', f: melt(.02, limbs([-.14, .41, 0, .034], [-.2, .33, .03, .031], [-.215, .25, -.01, .032]), egg([-.22, .225, -.02], [.033, .045, .036])), box: [-.3, .16, -.12, -.1, .5, .1], size: .011 },
    { zone: 'skin', f: skull, box: B(.2, .46, .84, -.27, .13), size: .012 },
    { zone: 'hair', f: hair(H, R, { up, low: .35, thick: .1 }), box: B(.2, .46, .88, -.25, .17), size: .012 },
    ...face(skull, H, R, { up, smile: 1, brow: .4, eye: .23 }),
    ...balls([.215, .255, .01], .1),
  ]
}

const points = (n, r, y0, tall, lean, back = 0) => { const top = (a) => { const t = Math.abs((((a / TAU) * n) % 1 + 1) % 1 - .5) * 2; return back + (tall - back) * t ** 1.25 }; return { top, at: (a, k, inside) => { const y = k * top(a), q = r + y * lean - (inside ? .012 : 0); return [Math.cos(a) * q, y0 + y, Math.sin(a) * q] } } }
/** A crown: a rolled foot, wide points that lean out, a ball on each. */
const crownBody = (n, r, tall, lean, back, balls) => (fine) => {
  const m = new Mesh(), c = points(n, r, 0, tall, lean, back), nu = n * (fine ? 8 : 4)
  for (const inside of [false, true]) m.skin(nu, fine ? 3 : 1, (u, v) => c.at(u * TAU, v, inside), { look: () => none, flip: inside })
  const loop = (q, y, w) => m.add(tube(Array.from({ length: (fine ? 24 : 14) + 1 }, (_, i, N = fine ? 24 : 14) => [Math.cos(i / N * TAU) * q, y, Math.sin(i / N * TAU) * q]), w, fine ? 6 : 4, none, false))
  loop(r + .003, .012, .019); if (fine) loop(r + .012, .05, .009)
  for (let i = 0; i < n; i++) { const a = i / n * TAU, q = r + tall * lean; m.place(ball(balls, fine ? 5 : 3, none), [Math.cos(a) * q, tall + balls * .4, Math.sin(a) * q]) }
  return m
}
const tilted = (make, at, pitch = 0) => (fine) => new Mesh().place(make(fine), at, 0, 1, pitch)

export function king() {
  const H = [0, .975, -.1], R = .17, up = .1, skull = head(H, R, { up, jaw: .95, wide: .92 })
  const torso = loft([[.4, .145, .11, .035], [.47, .15, .112, .03], [.58, .17, .116, .0], [.7, .192, .12, -.04], [.78, .165, .1, -.07], [.835, .07, .065, -.09]], .03)
  const shirt = melt(.045, torso, limbs([.16, .745, -.055, .07], [.285, .675, .0, .07]), limbs([-.16, .745, -.055, .07], [-.285, .675, .0, .07]))
  const arm = (s) => melt(.02, limbs([s * .27, .685, .0, .05], [s * .37, .6, .03, .05], [s * .235, .475, -.01, .043]), egg([s * .195, .46, -.02], [.052, .04, .055]))
  return [
    ...legs([.375, .08, .03], [[.135, .02], [-.135, .02]], { r: .066 }),
    { zone: 'shirt', f: shirt, box: B(.38, .37, .87, -.22), kit: across(.22, .4, .82) },
    { zone: 'plain', f: arm(1), box: [.12, .4, -.13, .44, .77, .12], size: .012 }, { zone: 'plain', f: arm(-1), box: [-.44, .4, -.13, -.12, .77, .12], size: .012 },
    // The captain's band: wide, around the left upper arm, and it sticks out from the sleeve.
    { zone: 'band', f: both(grow(limbs([-.1, .775, -.075, .07], [-.34, .642, .02, .07]), .018), turn(box([-.24, .7, -.02], [.05, .3, .3], .012), [-.24, .7, -.02], [0, 0, .5])), box: [-.4, .55, -.16, -.12, .86, .14], size: .01, kit: (p) => [0, ((-p[0] - .24) * .87 + (.7 - p[1]) * .49) / .1 + .5] },
    { zone: 'skin', f: skull, box: B(.2, .76, 1.18, -.34, .1) },
    { zone: 'hair', f: hair(H, R, { up, wide: .92, low: .45 }), box: B(.2, .78, 1.2, -.3, .12) },
    // A short beard.
    { zone: 'hair', f: turn(carve(grow(melt(.05, egg([0, H[1] - R * .5, H[2] - R * .25], [R * .88, R * .58, R * .72])), .006), .02, egg([0, H[1] - R * .2, H[2] - R * 1.15], [R * .62, R * .44, R * .6]), box([0, H[1] + .1, H[2]], [.3, .1, .3], .01)), H, [up, 0, 0]), box: B(.2, .76, 1.0, -.32, .1), size: .012 },
    ...face(skull, H, R, { up, mood: .3, smile: .5, brow: .65 }),
    { zone: 'number', make: (fine) => number('4', shirt, [0, .605], .27, .021, fine ? 6 : 4) },
    { zone: 'brass', make: tilted(crownBody(5, .168, .125, .8, .04, .036), [0, 1.07, -.085], .04) },
    { zone: 'felt', make: tilted((fine) => new Mesh().skin(fine ? 20 : 10, fine ? 5 : 3, (u, v) => { const a = u * TAU, b = v * Math.PI / 2, r = .163 * Math.cos(b) * (1 + .04 * Math.cos(a * 6)); return [Math.cos(a) * r, .03 + Math.sin(b) * .165, Math.sin(a) * r] }, { look: () => none }), [0, 1.07, -.085], .04) },
    // The cross of a chess king.
    { zone: 'brass', f: shift(melt(.02, sphere([0, -.01, 0], .07), box([0, .17, 0], [.05, .17, .042], .018), box([0, .205, 0], [.145, .05, .042], .018)), [0, 1.31, -.085]), box: [-.17, 1.24, -.18, .17, 1.67, .01], size: .0095, loose: true },
  ]
}

export function queen() {
  const H = [0, .935, -.11], R = .155, up = .1, skull = head(H, R, { up, jaw: .35, wide: .92 })
  const pleat = (p, k) => k * Math.cos(Math.atan2(p[2], p[0]) * 12), skirt0 = loft([[T - .01, .285, .27, .02], [.2, .262, .248, .02], [.3, .215, .2, .012], [.4, .155, .14, .0], [.5, .103, .09, -.01], [.53, .1, .085, -.01]], .03), skirt = (p) => skirt0(p) + pleat(p, .013 * Math.min(Math.max((.5 - p[1]) / .25, 0), 1))
  const torso = loft([[.47, .112, .094, .005], [.53, .108, .09, .0], [.62, .132, .102, -.025], [.71, .148, .1, -.062], [.765, .12, .08, -.085], [.81, .05, .046, -.1]], .025)
  const shirt = melt(.035, torso, limbs([.12, .735, -.065, .055], [.21, .665, -.03, .056]), limbs([-.12, .735, -.065, .055], [-.21, .665, -.03, .056]))
  const arm = (s) => melt(.018, limbs([s * .185, .675, -.022, .035], [s * .262, .56, .02, .032], [s * .285, .44, -.03, .029]), egg([s * .3, .405, -.045], [.032, .046, .036], (v) => v))
  return [
    { zone: 'skirt', f: skirt, box: B(.31, T - .02, .56, -.3, .32), size: .0135, kit: around(T, .5), soft: 1.15 },
    { zone: 'trim', f: both(grow(skirt, .008), box([0, T + .04, 0], [.4, .022, .4], .01)), box: B(.34, T - .01, T + .08, -.34, .36), size: .012, soft: 1.2 },
    { zone: 'shirt', f: shirt, box: B(.29, .45, .84, -.2), kit: across(.15, .48, .79) },
    { zone: 'plain', f: arm(1), box: [.14, .33, -.12, .38, .74, .08], size: .011 }, { zone: 'plain', f: arm(-1), box: [-.38, .33, -.12, -.14, .74, .08], size: .011 },
    { zone: 'skin', f: melt(.02, skull, limbs([0, .78, -.095, .046], [0, .86, -.1, .05])), box: B(.19, .74, 1.13, -.32, .09), size: .012 },
    // Hair up in a bun: the ball on top of a chess queen.
    { zone: 'hair', f: hair(H, R, { up, wide: .92, low: .55, thick: .12 }), box: B(.19, .76, 1.14, -.3, .1), size: .012 },
    { zone: 'hair', f: melt(.03, sphere([0, 1.175, -.065], .094), limbs([0, 1.06, -.08, .07], [0, 1.1, -.075, .06])), box: B(.13, 1.02, 1.28, -.16, .1), size: .011, loose: true },
    ...face(skull, H, R, { up, smile: .8, brow: .35, eye: .22, mood: .2 }),
    { zone: 'number', make: (fine) => number('10', shirt, [0, .665], .2, .0175, fine ? 6 : 4) },
    { zone: 'steel', make: tilted(crownBody(7, .14, .235, .72, .05, .036), [0, 1.03, -.085], .0) },
    { zone: 'gem', make: tilted((fine) => { const m = new Mesh(); for (let i = 0; i < 7; i++) { const a = (i + .5) / 7 * TAU; m.place(ball(.02, fine ? 4 : 2, none), [Math.cos(a) * .153, .022, Math.sin(a) * .153]) } return m }, [0, 1.03, -.085], .0) },
  ]
}

/** The slim winger, a foot on the ball and both arms out for balance. He wears a tall round hat with the cut of a chess bishop. */
export function bishop() {
  const H = [0, .875, -.075], R = .138, up = .1, skull = head(H, R, { up, jaw: .45, wide: .92 })
  const torso = loft([[.4, .094, .078, .02], [.47, .09, .074, .015], [.56, .098, .078, -.005], [.65, .114, .08, -.035], [.705, .098, .068, -.055], [.745, .045, .044, -.068]], .025)
  const shirt = melt(.035, torso, limbs([.092, .678, -.04, .048], [.178, .635, -.025, .05]), limbs([-.092, .678, -.04, .048], [-.178, .625, -.01, .05]))
  const arms = melt(.016, limbs([.17, .64, -.025, .034], [.27, .585, -.02, .031], [.375, .575, -.075, .028]), egg([.41, .575, -.095], [.044, .03, .036]), limbs([-.17, .63, -.01, .034], [-.27, .565, .02, .031], [-.345, .495, -.01, .028]), egg([-.367, .468, -.022], [.033, .04, .034]))
  const y = H[1] + R * .6, z = H[2] + .02
  const bulb = loft([[y - .01, .118, .118, z], [y + .05, .138, .138, z + .002], [y + .15, .166, .166, z + .004], [y + .26, .148, .148, z + .006], [y + .36, .088, .088, z + .008], [y + .41, .035, .035, z + .01]], .03)
  const slot = turn(box([.12, y + .3, z], [.13, .036, .4], .008), [.12, y + .3, z], [0, 0, .9])
  return [
    ...legs([.385, .05, .02], [[.08, .035], [-.125, -.03, .125]], { r: .046 }),
    ...balls([-.135, T + .07, -.045], .078),
    { zone: 'shirt', f: shirt, box: B(.25, .37, .78, -.16), size: .0125, kit: across(.13, .4, .73) },
    { zone: 'plain', f: arms, box: B(.47, .41, .71, -.16), size: .011 },
    { zone: 'skin', f: melt(.02, skull, limbs([0, .72, -.062, .04], [0, .8, -.07, .044])), box: B(.18, .69, 1.06, -.27, .09), size: .012 },
    { zone: 'hair', f: hair(H, R, { up, wide: .9, low: .3, thick: .045, tufts: [limbs([.03, H[1] + R * .72, H[2] - R * .72, .034], [-.06, H[1] + R * .66, H[2] - R * .78, .026])] }), box: B(.18, .71, 1.07, -.25, .12), size: .012 },
    { zone: 'hat', f: carve(bulb, .012, slot), box: B(.19, y - .03, y + .44, -.26, .16), size: .0105 },
    { zone: 'hatband', f: both(grow(bulb, -.05), grow(slot, .014)), box: B(.16, y, y + .42, -.22, .12), size: .0115 },
    { zone: 'hatband', make: (fine) => { const m = new Mesh(), N = fine ? 26 : 14, loop = (r, h, w) => m.add(tube(Array.from({ length: N + 1 }, (_, i) => [Math.cos(i / N * TAU) * r, h, z + Math.sin(i / N * TAU) * r]), w, fine ? 6 : 4, none, false)); loop(.131, y + .002, .026); if (fine) loop(.137, y + .034, .012); return m } },
    { zone: 'brass', make: (fine) => new Mesh().place(ball(.042, fine ? 6 : 4, none), [0, y + .437, z + .01]) },
    ...face(skull, H, R, { up, mood: -.3, smile: 1, brow: .5, look: [.1, .1] }),
    { zone: 'number', make: (fine) => number('11', shirt, [0, .57], .2, .0165, fine ? 6 : 4) },
  ]
}

export function rook() {
  const H = [0, .82, -.02], R = .14, up = .18, skull = head(H, R, { up, jaw: .7 }), n = 6
  const wall = loft([[T - .01, .258, .258], [.18, .255, .255], [.23, .235, .235], [.4, .226, .226], [.58, .24, .24], [.64, .28, .28], [.69, .322, .322], [.95, .335, .335]], .016)
  const gap = (p) => { const a = Math.atan2(p[2], p[0]), s = TAU / n, t = ((a + s / 2 + s / 2) % s + s) % s - s / 2, r = Math.hypot(p[0], p[2]); return Math.max(Math.abs(Math.sin(t) * r) - .078, .775 - p[1]) }
  const tower = carve(wall, .014, gap, (p) => Math.max(Math.hypot(p[0], p[2]) - .225, .7 - p[1]))
  const chest = melt(.03, loft([[.66, .13, .1, 0], [.72, .135, .1, 0], [.77, .1, .08, -.01], [.8, .05, .05, -.02]], .02), limbs([.1, .74, 0, .055], [.2, .78, -.02, .052]), limbs([-.1, .74, 0, .055], [-.2, .78, -.02, .052]))
  // Big gloves that hold the wall.
  const glove = (s) => melt(.016, egg([s * .285, .81, -.02], [.062, .05, .068]), ...[-1, 0, 1].map((k) => limbs([s * .3, .815, -.02 + k * .042, .025], [s * .35, .775, -.022 + k * .046, .023])), limbs([s * .25, .83, -.07, .024], [s * .26, .85, -.1, .02]))
  const window_ = (z) => turn(box([0, .42, z], [.036, .085, .05], .034), [0, .42, z], [0, 0, 0])
  return [
    { zone: 'tower', f: carve(tower, .01, window_(-.235), window_(.235)), box: B(.36, T - .02, .97, -.36), size: .0125, kit: around(T, .69), soft: .62 },
    { zone: 'hollow', f: loft([[.3, .206, .206], [.55, .206, .206], [.705, .228, .228]], .01), box: B(.25, .28, .72, -.25), size: .02, soft: 2 },
    // A few blocks stand out of the wall.
    { zone: 'tower', f: (p) => { let d = 9; for (const [a, y] of [[.5, .3], [1.15, .5], [2.2, .32], [2.5, .53], [3.9, .3], [3.6, .52], [5.1, .5], [5.7, .33]]) { const r = .234, c = Math.cos(a), s = Math.sin(a), q = [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; d = Math.min(d, box([r, y, 0], [.018, .038, .062], .012)(q)) } return d }, box: B(.3, .22, .6, -.3), size: .012, kit: around(T, .69), loose: true, soft: 1.3 },
    { zone: 'keeper', f: chest, box: B(.28, .64, .86, -.16) },
    { zone: 'glove', f: glove(1), box: [.17, .68, -.14, .42, .9, .1], size: .011, loose: true }, { zone: 'glove', f: glove(-1), box: [-.42, .68, -.14, -.17, .9, .1], size: .011, loose: true },
    { zone: 'skin', f: skull, box: B(.19, .68, 1.03, -.24, .13), size: .012 },
    { zone: 'hair', f: hair(H, R, { up, low: .5, thick: .1 }), box: B(.19, .7, 1.05, -.22, .15), size: .012 },
    ...face(skull, H, R, { up, mood: -.1, smile: 1, brow: .5 }),
  ]
}

export function knight() {
  // The horse stands slantwise, so that its head makes the outline from the front and from behind.
  const yaw = .95, spin = (f) => turn(f, [0, 0, 0], [0, yaw, 0]), c = Math.cos(yaw), s = Math.sin(yaw), back = (p) => [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c], go = (p) => [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]
  const neck = limbs([0, .47, -.1, .125], [0, .62, -.16, .108], [0, .78, -.175, .09], [0, .92, -.17, .078])
  const skull = melt(.05, egg([0, .945, -.2], [.078, .09, .1]), limbs([0, .93, -.24, .075], [0, .85, -.355, .057], [0, .805, -.415, .056]), egg([0, .885, -.235], [.07, .085, .075]))
  const C0 = [0, .5, -.06], K = 1.17, big = (f) => zoom(f, C0, K), bigger = (m) => { for (let i = 0; i < m.pos.length; i++) m.pos[i] = (m.pos[i] - C0[i % 3]) * K + C0[i % 3]; return m }
  const body = melt(.07, loft([[.3, .07, .15, .02], [.36, .115, .215, .02], [.46, .125, .225, .02], [.54, .09, .17, .02], [.57, .05, .1, .02]], .04), big(neck), egg([0, .46, .17], [.125, .12, .115]), egg([0, .42, -.13], [.12, .12, .1]))
  const leg = (x, z, k) => limbs([x, .38, z, .06], [x * 1.05, .26, z + k, .04], [x * 1.05, T + .03, z, .043])
  const horse = spin(melt(.035, body, big(skull), leg(.075, -.15, -.015), leg(-.075, -.13, -.015), leg(.075, .19, .02), leg(-.075, .2, .02)))
  const ear = (x) => limbs([x, 1.0, -.18, .036], [x * 1.35, 1.08, -.19, .034], [x * 1.45, 1.165, -.205, .008])
  const mane = (p) => { let d = 9; const L = [[1.06, -.235], [1.045, -.15], [.99, -.095], [.9, -.075], [.81, -.072], [.72, -.055], [.63, -.03]]; L.forEach(([y, z], i) => { d = Math.min(d, egg([(i % 2 ? .012 : -.012), y, z], [.04, .058, .055])(p)) }); return d }
  const top = [0, .67, .1], torso = melt(.03, loft([[.53, .095, .09, .1], [.6, .1, .088, .095], [.68, .108, .084, .08], [.74, .09, .07, .065], [.785, .045, .045, .055]], .022), limbs([.088, .72, .065, .045], [.145, .65, .035, .046]), limbs([-.088, .72, .065, .045], [-.145, .65, .035, .046]))
  const H = [0, .855, .06], R = .115, up = .16, skullR = head(H, R, { up, jaw: .7 }), look = .45
  // The rider turns from the horse toward the other side of the board.
  const rider = (f) => spin(turn(f, [0, 0, .08], [0, -look, 0])), place = (p) => { const q = [p[0], p[1], p[2] - .08], C = Math.cos(-look), S = Math.sin(-look); return go([q[0] * C + q[2] * S, q[1], -q[0] * S + q[2] * C + .08]) }, placeAll = (make) => (fine) => { const m = make(fine); for (let i = 0; i < m.pos.length; i += 3) { const a = place([m.pos[i], m.pos[i + 1], m.pos[i + 2]]), b = place([m.pos[i] + m.nor[i], m.pos[i + 1] + m.nor[i + 1], m.pos[i + 2] + m.nor[i + 2]]); for (let k = 0; k < 3; k++) { m.pos[i + k] = a[k]; m.nor[i + k] = b[k] - a[k] } } return m }, turnOnly = (make) => (fine) => { const m = make(fine); for (let i = 0; i < m.pos.length; i += 3) { const a = go([m.pos[i], m.pos[i + 1], m.pos[i + 2]]), b = go([m.nor[i], m.nor[i + 1], m.nor[i + 2]]); for (let k = 0; k < 3; k++) { m.pos[i + k] = a[k]; m.nor[i + k] = b[k] } } return m }
  const cloth = both(grow(melt(.07, loft([[.3, .07, .15, .02], [.36, .115, .215, .02], [.46, .125, .225, .02], [.54, .09, .17, .02], [.57, .05, .1, .02]], .04), egg([0, .46, .17], [.125, .12, .115])), .018), box([0, .46, .115], [.3, .13, .145], .03))
  const W = [-.58, T - .02, -.58, .58, 1.3, .5], local = (kit) => (p) => kit(back(p)), un = (kit) => (p) => { const q = back(p), C = Math.cos(look), S = Math.sin(look), z = q[2] - .08; return kit([q[0] * C + z * S, q[1], -q[0] * S + z * C + .08]) }
  const thigh = (x) => limbs([x * .09, .57, .08, .06], [x * .155, .5, -.01, .052]), shin = (x) => limbs([x * .158, .48, -.015, .042], [x * .165, .36, .03, .037])
  return [
    { zone: 'horse', f: horse, box: W, size: .0135 },
    { zone: 'horse', f: spin(big((p) => Math.min(ear(.045)(p), ear(-.045)(p)))), box: [-.4, .98, -.45, .4, 1.34, .2], size: .01, loose: true },
    { zone: 'muzzle', f: spin(big(both(grow(skull, .004), (p) => p[2] + .352 + (p[1] - .84) * .35))), box: [-.58, .7, -.58, .58, 1.1, .3], size: .011 },
    { zone: 'mane', f: spin(big(mane)), box: [-.42, .55, -.42, .42, 1.28, .3], size: .0115 },
    { zone: 'mane', f: spin(limbs([0, .53, .265, .04], [0, .5, .335, .05], [0, .36, .365, .048], [0, .24, .345, .018])), box: [-.45, .2, -.45, .45, .6, .45], size: .0125 },
    { zone: 'boot', f: spin((p) => Math.min(...[[.079, -.15], [-.079, -.13], [.079, .19], [-.079, .2]].map(([x, z]) => box([x, T + .022, z], [.05, .032, .053], .02)(p)))), box: [-.4, T - .01, -.4, .4, T + .07, .4], size: .0115 },
    { zone: 'cloth', f: spin(cloth), box: [-.4, .3, -.4, .4, .62, .4], size: .0125, kit: local((p) => [(p[2] + .05) / .33, (p[1] - .33) / .25]) },
    { zone: 'ink', make: turnOnly((fine) => { const m = new Mesh(); for (const x of [-1, 1]) m.place(ball(.021, fine ? 5 : 3, none), [x * .074, .935, -.262]); return bigger(m) }) },
    { zone: 'leather', make: turnOnly((fine) => { const m = new Mesh(), N = fine ? 14 : 8, loop = (c, a, b, r) => m.add(tube(Array.from({ length: N + 1 }, (_, i) => { const t = i / N * TAU; return [c[0] + Math.cos(t) * a, c[1] + Math.sin(t) * b * .88, c[2] + Math.sin(t) * b * .48] }), r, fine ? 5 : 3, none, false)); loop([0, .862, -.335], .066, .066, .011); for (const x of [-1, 1]) m.add(tube([[x * .066, .85, -.34], [x * .09, .76, -.2], [x * .1, .66, -.07], [x * .06, .62, -.01]], .009, fine ? 4 : 3, none, false)); return bigger(m) }) },
    { zone: 'shorts', f: spin(melt(.03, thigh(1), thigh(-1), egg([0, .57, .1], [.1, .05, .09]))), box: [-.35, .4, -.35, .35, .66, .35], size: .012 },
    { zone: 'sock', f: spin((p) => Math.min(shin(1)(p), shin(-1)(p))), box: [-.35, .28, -.35, .35, .56, .35], size: .012, loose: true },
    { zone: 'boot', f: spin((p) => Math.min(egg([.17, .335, .005], [.036, .034, .065])(p), egg([-.17, .335, .005], [.036, .034, .065])(p))), box: [-.35, .28, -.35, .35, .4, .35], size: .0115, loose: true },
    { zone: 'shirt', f: rider(torso), box: [-.3, .5, -.3, .3, .82, .3], size: .0125, kit: un(across(.12, .54, .76)) },
    { zone: 'plain', f: rider(melt(.015, limbs([.14, .655, .035, .032], [.15, .6, -.04, .029], [.07, .61, -.1, .029]), limbs([-.14, .655, .035, .032], [-.15, .6, -.04, .029], [-.07, .61, -.1, .029]), sphere([.06, .612, -.115], .034), sphere([-.06, .612, -.115], .034))), box: [-.35, .5, -.35, .35, .72, .3], size: .0115 },
    { zone: 'skin', f: rider(skullR), box: [-.3, .73, -.3, .3, 1.04, .3], size: .012 },
    { zone: 'hair', f: rider(hair(H, R, { up, low: .45, thick: .1 })), box: [-.3, .74, -.3, .3, 1.06, .32], size: .012 },
    ...face(skullR, H, R, { up, smile: .9, brow: .5, eye: .22 }).map((p) => ({ ...p, make: placeAll(p.make) })),
    { zone: 'number', make: placeAll((fine) => number('7', torso, [0, .63], .22, .017, fine ? 6 : 4)) },
  ]
}
king.scale = 0.92; queen.scale = 1; rook.scale = 1.04; bishop.scale = 0.96; knight.scale = 1.02; pawn.scale = 1.05
export const PEOPLE = { king, queen, rook, bishop, knight, pawn }
export { turned }
