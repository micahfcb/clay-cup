/** The classic chess pieces in the same clay: turned bodies with the usual outlines, and a sculpted horse's head. */
import { FOOT } from '../../src/scene/grounds/chess/zones.ts'
import { carve, egg, limb, melt, sphere } from '../lib/sculpt.mjs'
import { ball, Mesh, none, tube } from './people.mjs'
import { both, box, grow, shift, turn } from './forms.mjs'

const T = FOOT, TAU = Math.PI * 2, around = (low, high) => (p) => [Math.atan2(p[2], p[0]) / TAU + .5, (p[1] - low) / (high - low)]
/** A body from the lathe, sculpted, so that the edges stay soft. line: [height, radius], straight between the points. */
const lathe = (line, round = .012) => (p) => {
  const r = Math.hypot(p[0], p[2]), y = p[1]; let d = 9, inside = false
  const q = [[line[0][0], 0], ...line, [line.at(-1)[0], 0]]
  for (let i = 0; i + 1 < q.length; i++) { const [ay, ar] = q[i], [by, br] = q[i + 1], dy = by - ay, dr = br - ar, t = Math.min(Math.max(((y - ay) * dy + (r - ar) * dr) / (dy * dy + dr * dr || 1), 0), 1); if (ar + br > 0 && !(i === 0 || i === q.length - 2) || i === 0 || i === q.length - 2) d = Math.min(d, Math.hypot(y - ay - dy * t, r - ar - dr * t)); if ((ay > y) !== (by > y) && r < (br - ar) * (y - ay) / (by - ay) + ar) inside = !inside }
  return (inside ? -d : d) - round
}
const around_ = (r, y, w, n) => tube(Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * TAU) * r, y, Math.sin(i / n * TAU) * r]), w, 6, none, false)
/** The turned foot, stem and collar that all big pieces share. */
const stem = (high, waist, neck) => [[T, .265], [T + .05, .262], [T + .085, .225], [T + .12, .2], [T + .2, .15], [T + .34, waist + .018], [high - .1, waist], [high - .03, neck]]
const body = (line, top, w = .3) => ({ zone: 'tower', f: lathe(line), box: [-w, T - .02, -w, w, top, w], size: .0125, kit: around(T, top) })
const ring = (r, y, w = .022) => ({ zone: 'trim', make: (fine) => around_(r, y, w, fine ? 28 : 14) })

const king = () => [
  body([...stem(.95, .1, .14), [.97, .13], [1.2, .185], [1.24, .17], [1.3, .06], [1.31, .03]], 1.35), ring(.155, .93, .028), ring(.118, .88, .02), ring(.235, T + .095, .018), ring(.182, 1.205, .02),
  { zone: 'brass', f: shift(melt(.02, sphere([0, 0, 0], .05), box([0, .13, 0], [.034, .13, .03], .016), box([0, .155, 0], [.1, .036, .03], .016)), [0, 1.34, 0]), box: [-.13, 1.28, -.07, .13, 1.62, .07], size: .0095, loose: true },
]
const queen = () => [
  { ...body([...stem(.9, .092, .13), [.92, .11], [1.13, .195], [1.14, .175], [1.11, .1]], 1.2), f: carve(lathe([...stem(.9, .092, .13), [.92, .11], [1.13, .195], [1.14, .175], [1.11, .1]]), .02, (p) => { const s = TAU / 9, a = (((Math.atan2(p[2], p[0]) % s) + s) % s) - s / 2, r = Math.hypot(p[0], p[2]); return Math.hypot(Math.sin(a) * r, p[1] - 1.185) - .05 }) }, ring(.145, .88, .027), ring(.108, .83, .019), ring(.235, T + .095, .018),
  { zone: 'steel', make: (fine) => { const m = new Mesh(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; m.place(ball(.032, fine ? 5 : 3, none), [Math.cos(a) * .186, 1.16, Math.sin(a) * .186]) } return m } }, { zone: 'steel', make: (fine) => new Mesh().place(ball(.065, fine ? 7 : 4, none), [0, 1.19, 0]) },
]
const bishop = () => {
  const head = lathe([...stem(.82, .085, .12), [.84, .09], [.9, .135], [.97, .142], [1.05, .115], [1.13, .055], [1.155, .02]]), slot = turn(box([.1, 1.05, 0], [.12, .02, .4], .008), [.1, 1.05, 0], [0, 0, .85])
  return [{ ...body([[0, 0]], 1.19), f: carve(head, .012, slot) }, { zone: 'trim', f: both(grow(head, -.03), grow(slot, .014)), box: [-.2, .85, -.2, .2, 1.2, .2], size: .012 }, ring(.135, .8, .026), ring(.1, .755, .018), ring(.235, T + .095, .018), { zone: 'trim', make: (fine) => new Mesh().place(ball(.045, fine ? 6 : 4, none), [0, 1.195, 0]) }]
}
const rook = () => {
  const wall = lathe([[T, .265], [T + .05, .262], [T + .085, .225], [T + .12, .205], [T + .2, .175], [.55, .155], [.66, .165], [.7, .215], [.73, .228], [.92, .23]]), n = 6, s = TAU / n
  return [{ ...body([[0, 0]], .96), f: carve(wall, .012, (p) => Math.max(Math.hypot(p[0], p[2]) - .152, .8 - p[1]), (p) => { const a = (((Math.atan2(p[2], p[0]) + s / 2 + s / 2) % s) + s) % s - s / 2; return Math.max(Math.abs(Math.sin(a) * Math.hypot(p[0], p[2])) - .042, .85 - p[1]) }) }, ring(.2, .675, .022), ring(.235, T + .095, .018)]
}
const pawn = () => [body([[T, .235], [T + .045, .232], [T + .075, .2], [T + .11, .17], [T + .18, .115], [T + .3, .078], [T + .38, .075]], .55, .28), { zone: 'tower', f: sphere([0, .665, 0], .135), box: [-.16, .5, -.16, .16, .82, .16], size: .0125, kit: around(.53, .8) }, ring(.11, .53, .026), ring(.208, T + .085, .016)]
const knight = () => {
  const c = Math.cos(.95), s = Math.sin(.95), spin = (f) => (p) => f([p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c])
  const neck = melt(.06, limb([[0, .34, .05, .16], [0, .5, .07, .145], [0, .68, .045, .12], [0, .84, -.02, .1], [0, .9, -.06, .088]]), limb([[0, .4, -.05, .13], [0, .56, -.02, .11]]))
  const head = melt(.05, egg([0, .885, -.1], [.084, .1, .12]), limb([[0, .87, -.14, .082], [0, .775, -.28, .062], [0, .735, -.335, .058]]), egg([0, .81, -.11], [.078, .1, .085]))
  const ear = (x) => limb([[x, .96, -.03, .034], [x * 1.3, 1.03, -.03, .03], [x * 1.4, 1.1, -.045, .008]]), mane = (p) => Math.min(...[[1.0, -.07], [.98, .02], [.91, .08], [.82, .125], [.72, .155], [.61, .18], [.5, .19]].map(([y, z], i) => egg([i % 2 ? .012 : -.012, y, z], [.04, .062, .055])(p))), horse = melt(.03, neck, head)
  return [
    // Foot and horse are one lump: two lumps would hide each other's walls.
    { zone: 'tower', f: melt(.05, lathe([[T, .265], [T + .05, .262], [T + .085, .225], [T + .12, .2], [T + .2, .17]]), spin(horse)), box: [-.42, T - .02, -.42, .42, 1.06, .42], size: .0125, kit: (p) => [Math.atan2(p[2], p[0]) / TAU + .5, p[1] < .3 ? (p[1] - T) / (.9 - T) : Math.min(.8, .22 + (p[1] - .3) * 5)] }, ring(.235, T + .095, .018),
    { zone: 'tower', f: spin((p) => Math.min(ear(.05)(p), ear(-.05)(p))), box: [-.25, .92, -.25, .25, 1.14, .25], size: .01, loose: true, kit: () => [.04, .9] },
    { zone: 'trim', f: spin(mane), box: [-.35, .42, -.35, .35, 1.08, .35], size: .0115 },
    { zone: 'ink', make: (fine) => { const m = new Mesh(); for (const x of [-1, 1]) { const q = [x * .08, .885, -.17]; m.place(ball(.022, fine ? 5 : 3, none), [q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c]) } return m } },
  ]
}
king.scale = 0.97; queen.scale = bishop.scale = 1.01; rook.scale = knight.scale = 1.05; pawn.scale = 1.08
export const CLASSIC = { king, queen, rook, bishop, knight, pawn }
