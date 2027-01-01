/** Heads, faces and limbs that the figures share. All figures look toward -z, their right hand is at +x. Faces are invented. */
import { add, ball, Mesh, tube, unit } from '../../src/scene/mesh.ts'
import { carve, egg, limb, melt, sphere } from '../lib/sculpt.mjs'
import { meet, turn } from './forms.mjs'

const none = { c: [0, 0, 0] }
export const limbs = (...p) => limb(p)
/** A head with cheeks, nose and ears. `up` tips the face toward the sky, in radians. */
export function head(c, R, { up = .2, ears = true, wide = .95, jaw = .5 } = {}) {
  const f = melt(R * .35, egg(c, [R * wide, R * .98, R * .93]), egg([c[0], c[1] - R * .42, c[2] - R * .22], [R * (.52 + jaw * .36), R * .52, R * .62]))
  const g = melt(R * .1, f, egg([c[0], c[1] - R * .1, c[2] - R * 1.0], [R * .14, R * .13, R * .17]), ...(ears ? [-1, 1].map((s) => egg([c[0] + s * R * wide, c[1] - R * .08, c[2] + R * .06], [R * .13, R * .25, R * .18])) : []))
  return turn(g, c, [up, 0, 0])
}
const away = (az, el, up) => { const a = az, d = [Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)], s = Math.sin(up), k = Math.cos(up); return [d[0], d[1] * k - d[2] * s, d[1] * s + d[2] * k] }
/** The place on a form that one meets in a direction from the middle. */
export const spot = (f, c, d) => meet(f, add(c, d, 1), [-d[0], -d[1], -d[2]])
/** Eyes, brows and mouth as their own small lumps. mood: how the brows lean. */
export function face(f, c, R, { up = .2, mood = 0, smile = .5, brow = .5, look = [0, 0], eye = .2 } = {}) {
  const at = (az, el) => spot(f, c, away(az, el, up)), eyes = [-1, 1].map((s) => { const p = at(s * .4, .1); return { s, p, d: unit([p[0] - c[0], p[1] - c[1], p[2] - c[2]]) } })
  return [
    { zone: 'white', make: (fine) => { const m = new Mesh(); for (const e of eyes) m.place(ball(R * eye, fine ? 6 : 4, none), add(e.p, e.d, -R * .04)); return m } },
    { zone: 'ink', make: (fine) => { const m = new Mesh(); for (const e of eyes) m.place(ball(R * eye * .62, fine ? 5 : 3, none), add(add(e.p, away(e.s * .25 + look[0], .12 + look[1], up), R * eye * .56), e.d, -R * .02)); return m } },
    { zone: 'hair', make: (fine) => { const m = new Mesh(); for (const s of [-1, 1]) m.add(tube([[.17, .36 - mood * .1], [.42, .46 + mood * .03], [.68, .36 + mood * .12]].map(([a, e]) => add(at(s * a, e), away(s * a, e, up), R * .03)), (t) => R * .1 * brow * 1.6 * (1 - .3 * Math.abs(t * 2 - 1)), fine ? 5 : 3, none)); return m } },
    { zone: 'mouth', make: (fine) => tube([-1, -.5, 0, .5, 1].map((t) => add(at(t * .3 + .02, -.42 + Math.abs(t) ** 2 * .16 * smile), away(t * .3, -.42, up), -R * .005)), (t) => R * .055 * (1.1 - Math.abs(t * 2 - 1) * .5), fine ? 5 : 3, none) },
  ]
}
/** Hair as a cap that leaves the face free. `tufts`: extra locks. */
export function hair(c, R, { up = .2, wide = .95, thick = .09, low = .5, tufts = [] } = {}) {
  const k = 1 + thick, cap = melt(R * .12, egg([c[0], c[1] + R * .03, c[2] + R * .04], [R * wide * k, R * k, R * .96 * k]), ...tufts), free = egg([c[0], c[1] - R * .42, c[2] - R * .82], [R * .9, R * .98, R * .86]), under = egg([c[0], c[1] - R * (1.05 + (1 - low)), c[2] + R * .1], [R * 1.6, R * .75, R * 1.6])
  return turn(carve(cap, R * .1, free, under), c, [up, 0, 0])
}
export { add, ball, Mesh, none, sphere, tube, unit }
