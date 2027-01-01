/** The six looks of the loose clay ball. Each has its own colour family and its own drawing, so that a heap of them can be told apart on a phone. */
import type { Ball } from '../../contract.ts'
import type { Pieces } from '../ground.ts'
import { geometry } from '../geometry.ts'
import { ball as patched, RADIUS, skinned } from '../grounds/mancala/ball.ts'
import type { Colors } from '../kit.ts'
import { add, cross, linear, Mesh, mixed, RELIEF, unit, type V3 } from '../mesh.ts'

const TAU = Math.PI * 2, r = RADIUS, AXES: V3[] = [[0, 1, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, -1, 0]]
const low = (y: number) => 1 - 0.5 * Math.min(Math.max(-y, 0), 1)
/** A figure that lies on the ball like a thin piece of clay: rings of points around `axis`, from the middle outwards, as angles on the ball. */
function patch(m: Mesh, axis: V3, rings: ((i: number) => number)[], n: number, c: (ring: number) => V3, turn = 0, gloss = 0.6, off: [number, number] = [0, 0]) {
  const a = unit(axis), x = unit(cross(Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], a)), y = cross(a, x)
  const spot = (i: number, s: number, lift: number, col: V3) => { const t = (i / n) * TAU + turn, dir = add(add([0, 0, 0], x, Math.sin(s) * Math.cos(t) + off[0]), y, Math.sin(s) * Math.sin(t) + off[1]), d = unit(add(dir, a, Math.cos(s))); return m.point([d[0] * r * lift, d[1] * r * lift + r, d[2] * r * lift], d, { c: col, gloss, sky: low(d[1]) }, [(d[0] + d[1] * 0.4) * r * RELIEF, (d[2] + d[1] * 0.6) * r * RELIEF]) }
  const mid = spot(0, 0, 1.035, c(0)); let inner: number[] = []
  rings.forEach((ring, k) => {
    const ids = Array.from({ length: n }, (_, i) => spot(i, ring(i), k === rings.length - 1 ? 1.012 : 1.035, c(k)))
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (!k) m.idx.push(mid, ids[i], ids[j]); else m.idx.push(inner[i], ids[i], ids[j], inner[i], ids[j], inner[j]) }
    inner = ids
  })
}
/** A plain ball under the figures, or one with winding bands. `band` gets the cell and gives its colour; the grid turns with `twist`. */
function globe(nu: number, nv: number, band: (i: number, v: number) => V3, gloss: number, twist = 0, wave = 0): Mesh {
  return new Mesh().skin(nu, nv, (u, v) => { const b = (Math.min(Math.max(v, 0), 1) - 0.5) * Math.PI + wave * Math.sin(u * TAU * 2) * Math.sin(v * Math.PI), a = u * TAU + twist * (v - 0.5) * TAU; return [Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r + r, Math.sin(a) * Math.cos(b) * r] },
    { seams: true, look: (u, v) => ({ c: band(Math.floor(u * nu), v), gloss, sky: low(Math.sin((v - 0.5) * Math.PI)) }), uv: (u, v) => [u * TAU * r, v * Math.PI * r] })
}
const C = { orange: linear('#e8591c'), sun: linear('#ffd23c'), cream: linear('#f8edd6'), night: linear('#2c3a9c'), dusk: linear('#4a57c4'), star: linear('#ffe48a'), sea: linear('#0f8f86'), foam: linear('#d8f2e4'), deep: linear('#0a5b6b'), pink: linear('#ee5a95'), sugar: linear('#fdeef0'), brass: linear('#ffc93a'), old: linear('#f0921e') }

/** Base at y 0, radius as in mancala. `n`: 2 for low quality, 3 for high. */
export function ball(look: Ball, kits: Colors[], n = 3): Mesh {
  const fine = n > 2
  if (look === 'clay') return patched(kits, n)
  if (look === 'gold') return skinned((five) => ({ c: five ? C.old : C.brass, gloss: 1, metal: five ? 0.75 : 0.6 }), n)
  if (look === 'candy') return globe(fine ? 24 : 16, fine ? 14 : 10, (i) => (Math.floor(i / (fine ? 3 : 2)) % 2 ? C.sugar : C.pink), 1, 0.55)
  if (look === 'marble') return globe(fine ? 28 : 18, fine ? 16 : 11, (_i, v) => { const k = Math.floor(v * (fine ? 16 : 11)) / (fine ? 16 : 11); return [C.deep, C.sea, C.foam, C.sea, C.deep, C.foam, C.sea, C.foam, C.sea][Math.min(8, Math.floor(k * 9))] }, 1, 0, 0.42)
  const m = new Mesh()
  if (look === 'sun') {
    m.add(globe(fine ? 22 : 14, fine ? 12 : 8, () => C.orange, 0.6)); const rays = fine ? 20 : 16
    for (const a of AXES) patch(m, a, [() => 0.27, () => 0.33, (i) => (i % 2 ? 0.36 : 0.66)], rays, () => C.sun, 0.2)
    return m
  }
  m.add(globe(fine ? 22 : 14, fine ? 12 : 8, (_i, v) => mixed(C.night, C.dusk, v > 0.55 ? 0.35 : 0), 0.8))
  const star = (a: V3, s: number, t: number) => patch(m, a, [(i) => (i % 2 ? s * 0.42 : s * 0.5), (i) => (i % 2 ? s * 0.44 : s)], 10, () => C.star, t, 0.7)
  // One large star on each side, small ones between, like a sky with a few bright lights.
  AXES.forEach((a, i) => star(a, 0.56, i * 0.7)); for (const a of [[1, 1, 1], [-1, 1, 1], [1, 1, -1], [-1, 1, -1]] as V3[]) star(a, 0.3, a[0]); return m
}
/** For the pictures of the menus. */
export const ballPieces = (look: Ball): Pieces => ({ kinds: ['ball'], careless: 0, body: () => ({ radius: RADIUS, height: RADIUS * 2 }), model: (_kind, _seat, kit, fine, kits = [kit]) => geometry(ball(look, kits, fine < 0.9 ? 2 : 3), true) })
