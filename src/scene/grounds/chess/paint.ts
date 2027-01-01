/**
 * Paints a model in the kit of a side. The file only knows zones (see zones.ts). Where two colours of a kit meet inside one
 * lump, the triangles are cut along the line, so that stripes have a clean seam on every quality level.
 */
import type { BufferGeometry } from 'three'
import type { Seat } from '../../../contract.ts'
import { bright, type Colors } from '../../kit.ts'
import { dim, linear, Mesh, mixed, RELIEF, type V3 } from '../../mesh.ts'
import { ZONE } from './zones.ts'

/** Colours along a number that runs over the lump: `cuts` are the places where the next colour starts. */
export type Bands = { along(u: number, v: number): number; cuts: number[]; colors: V3[]; /** u runs around the lump and starts again at 1. */ round?: boolean }
export type Paint = { c: V3 | Bands; gloss: number; metal?: number }

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const same = (k: Colors) => k.a.every((x, i) => Math.abs(x - k.b[i]) < 0.02)

/** The front of a shirt: u from the left to the right side, v from the hem to the collar. */
function shirt(k: Colors, n = 5): Bands {
  const u = (x: number) => x, v = (_: number, y: number) => y
  if (k.pattern === 'stripes') return { along: (x) => x * n, cuts: range(n - 1).map((i) => i + 1), colors: range(n).map((i) => (same(k) ? (i === (n >> 1) ? k.trim : k.a) : i % 2 ? k.b : k.a)) }
  if (k.pattern === 'halves') return { along: u, cuts: [0.5], colors: [k.a, k.b] }
  if (k.pattern === 'hoop') return { along: v, cuts: [0.4, 0.72], colors: [k.a, k.b, k.a] }
  if (k.pattern === 'sash') return { along: (x, y) => x - 0.5 + (y - 0.5) * 0.9, cuts: [-0.14, 0.14], colors: [k.a, k.b, k.a] }
  return { along: v, cuts: [0.1], colors: [k.mark, k.a] }
}
/** Something round, such as a tower or a skirt. */
function wrap(k: Colors, n = 12): Bands {
  const v = (_: number, y: number) => y
  if (k.pattern === 'stripes') return { along: (u) => u * n, cuts: range(n * 2).map((i) => i), colors: [k.a, ...range(n * 2).map((i) => (same(k) ? (i % 4 === 0 ? k.trim : k.a) : i % 2 ? k.b : k.a))], round: true }
  if (k.pattern === 'halves') return { along: (u) => u, cuts: [0.25, 0.75, 1.25, 1.75], colors: [k.a, k.b, k.a, k.b, k.a], round: true }
  if (k.pattern === 'hoop') return { along: v, cuts: [0.3, 0.62], colors: [k.a, k.b, k.a] }
  if (k.pattern === 'sash') return { along: (u, y) => u * 6 + y * 1.4, cuts: range(14), colors: [k.a, ...range(14).map((i) => (i % 2 ? k.b : k.a))], round: true }
  return { along: v, cuts: [0.14, 0.3], colors: [k.a, k.mark, k.a] }
}
/** Too close to white. */
const whitish = (c: V3) => bright(c) > 0.45 && Math.min(...c) > Math.max(...c) * 0.4
/** The bishop's hat wears the trim or the second colour, and is never white: that would look like something else. */
function hat(k: Colors): V3 {
  const far = (c: V3) => Math.hypot(...c.map((x, i) => Math.cbrt(x) - Math.cbrt(k.a[i])))
  return [k.trim, k.b].find((c) => !whitish(c) && far(c) > 0.25) ?? (whitish(k.a) ? k.sign : dim(k.a, 0.42))
}

/**
 * The relief lies on a figure as seen from the camera of its seat: from behind and above for seat 0, from the front for
 * seat 1. So no seam and no stretched print shows in play. Prints are a little smaller than on the big discs.
 */
const PRINT = RELIEF * 1.25, TILT: [number, number] = [Math.cos(0.75), Math.sin(0.75)]

const SKIN = ['#c98a5e', '#8f5a3a', '#e0a680', '#a86d45', '#d99a72', '#c08a62', '#e5b08c', '#b97b52', '#96623f', '#a8704a', '#9a6340', '#dba27a'].map(linear)
const HAIR = ['#2b2224', '#5b3523', '#7a4a26', '#241f22', '#a8692f', '#1f1b1e', '#3a2620', '#8a5a2c', '#26201f', '#56301e', '#2e2322', '#4a2c20'].map(linear)
const KINDS = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn']
const BRASS = linear('#f0b440'), SILVER = linear('#dfe3ea'), CREAM = linear('#f0e6d2'), INK = linear('#241f26')

function paints(kind: string, seat: Seat, k: Colors): Record<number, Paint> {
  const who = Math.max(KINDS.indexOf(kind), 0) * 2 + (seat & 1), pale = bright(k.a) > 0.3, warm = k.a[0] > k.a[2] * 2 && k.a[1] < 0.3
  const coat = pale ? linear('#e4d3b4') : linear('#8a4f2c'), mane = pale ? mixed(k.mark, CREAM, 0.1) : linear('#33221f'), sleeve = { c: k.a, gloss: 0.4 }
  return {
    [ZONE.skin]: { c: SKIN[who], gloss: 0.42 }, [ZONE.shirt]: { c: shirt(k), gloss: 0.38 }, [ZONE.shorts]: { c: dim(k.a, 0.82), gloss: 0.35 }, [ZONE.sock]: { c: k.mark, gloss: 0.3 }, [ZONE.boot]: { c: kind === 'knight' ? INK : linear('#2c2629'), gloss: 0.7 }, [ZONE.hair]: { c: HAIR[who], gloss: 0.5 },
    [ZONE.brass]: { c: BRASS, gloss: 0.85, metal: 1 }, [ZONE.steel]: { c: SILVER, gloss: 0.9, metal: 0.8 }, [ZONE.felt]: { c: linear(warm ? '#28469c' : '#b3202f'), gloss: 0.14 }, [ZONE.gem]: { c: linear(warm ? '#3f7fd0' : '#d22f4a'), gloss: 1 },
    [ZONE.band]: { c: { along: (_u, v) => v, cuts: [0.2, 0.8], colors: [k.sign, k.band, k.sign] }, gloss: 0.16 }, [ZONE.white]: { c: linear('#f4efe4'), gloss: 1 }, [ZONE.ink]: { c: linear('#17131a'), gloss: 1 }, [ZONE.mouth]: { c: mixed(dim(SKIN[who], 0.3), linear('#7c2f2c'), 0.25), gloss: 0.5 },
    [ZONE.hat]: { c: hat(k), gloss: 0.42 }, [ZONE.hatband]: { c: k.a, gloss: 0.35 },
    [ZONE.number]: { c: k.mark, gloss: 0.45 }, [ZONE.ballLight]: { c: CREAM, gloss: 0.5 }, [ZONE.ballDark]: { c: linear('#2b2b33'), gloss: 0.5 }, [ZONE.horse]: { c: coat, gloss: 0.45 }, [ZONE.mane]: { c: mane, gloss: 0.45 }, [ZONE.muzzle]: { c: mixed(coat, pale ? linear('#b98f78') : CREAM, pale ? 0.55 : 0.5), gloss: 0.5 },
    [ZONE.glove]: { c: linear('#f0902c'), gloss: 0.35 }, [ZONE.tower]: { c: wrap(k), gloss: 0.3 }, [ZONE.skirt]: { c: wrap(k), gloss: 0.35 }, [ZONE.hollow]: { c: dim(k.a, 0.16), gloss: 0.1 }, [ZONE.trim]: { c: k.mark, gloss: 0.4 }, [ZONE.keeper]: { c: linear(warm || (k.a[1] > k.a[0] && k.a[1] > k.a[2]) ? '#3fa6a0' : '#57a846'), gloss: 0.4 }, [ZONE.cloth]: { c: shirt(k), gloss: 0.3 },
    [ZONE.leather]: { c: linear('#5a3322'), gloss: 0.6 }, [ZONE.wood]: { c: linear('#a8743f'), gloss: 0.6 }, [ZONE.plain]: sleeve,
  }
}

/** Adds the painted model to `out`. */
export function paint(out: Mesh, g: BufferGeometry, kind: string, seat: Seat, kit: Colors, change?: (zone: number, p: Paint) => Paint): Mesh {
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color'), S = g.getAttribute('aSurf'), I = g.getIndex()!, table = paints(kind, seat, kit), seen = new Map<number, number>()
  const level = (x: number) => Math.round(Math.sqrt(x) * 255), sunAt = seat === 0 ? 1 : 2, near = seat === 0 ? 1 : -1
  /** A point on the way from a to b, with a colour. */
  const point = (a: number, b: number, t: number, c: V3, p: Paint, far: number, zone: number) => {
    const mix = (x: number, y: number) => x + (y - x) * t, at = (A: { getComponent(i: number, k: number): number }, k: number) => (t === 0 ? A.getComponent(a, k) : mix(A.getComponent(a, k), A.getComponent(b, k)))
    const x = at(P, 0), y = at(P, 1), z = at(P, 2), off = zone * 0.37
    return out.point([x, y, z], [at(N, 0), at(N, 1), at(N, 2)], { c, sky: at(S, 0), sun: at(S, sunAt), gloss: p.gloss, metal: p.metal ?? 0 }, [(x * near * far + off) * PRINT, (y * TILT[0] - z * near * far * TILT[1] + off) * PRINT])
  }
  for (let t = 0; t < I.count; t += 3) {
    const ids = [I.getX(t), I.getX(t + 1), I.getX(t + 2)], zone = level(C.getX(ids[0])), look = ids.reduce((n, i) => n + N.getY(i) * TILT[1] + N.getZ(i) * near * TILT[0], 0), far = look > 0 ? 1 : -1; let p = table[zone] ?? table[ZONE.plain]; if (change) p = change(zone, p)
    if (Array.isArray(p.c)) { const c = p.c; for (const i of ids) { const key = i * 128 + (far < 0 ? 64 : 0); let id = seen.get(key); if (id === undefined) seen.set(key, (id = point(i, i, 0, c, p, far, zone))); out.idx.push(id) } continue }
    const b = p.c, us = ids.map((i) => level(C.getY(i)) / 255), vs = ids.map((i) => level(C.getZ(i)) / 255)
    if (b.round && Math.max(...us) - Math.min(...us) > 0.5) for (let i = 0; i < 3; i++) if (us[i] < 0.5) us[i] += 1
    const s = ids.map((_, i) => b.along(us[i], vs[i])), low = Math.min(...s), high = Math.max(...s), cuts = b.cuts.filter((c) => c > low + 1e-5 && c < high - 1e-5), first = b.cuts.filter((c) => c <= low + 1e-5).length
    type Corner = { a: number; b: number; t: number; s: number }
    let rest: Corner[] = ids.map((i, k) => ({ a: i, b: i, t: 0, s: s[k] }))
    const put = (poly: Corner[], band: number) => { const c = b.colors[Math.min(band, b.colors.length - 1)], q = poly.map((v) => { if (v.a !== v.b) return point(v.a, v.b, v.t, c, p, far, zone); const key = v.a * 128 + 1 + band + (far < 0 ? 64 : 0); let id = seen.get(key); if (id === undefined) seen.set(key, (id = point(v.a, v.a, 0, c, p, far, zone))); return id }); for (let i = 1; i + 1 < q.length; i++) out.idx.push(q[0], q[i], q[i + 1]) }
    cuts.forEach((cut, k) => {
      const below: Corner[] = [], above: Corner[] = []
      rest.forEach((v, i) => {
        const w = rest[(i + 1) % rest.length]; (v.s <= cut ? below : above).push(v)
        // New corners lie on an edge of the first triangle: find it from the value along it.
        if ((v.s <= cut) !== (w.s <= cut)) { const f = (cut - v.s) / (w.s - v.s), q = between(v, w, f, cut); below.push(q); above.push(q) }
      })
      put(below, first + k); rest = above
    })
    put(rest, first + cuts.length)
    function between(v: Corner, w: Corner, f: number, cut: number): Corner {
      if (v.a === v.b && w.a === w.b) return { a: v.a, b: w.a, t: f, s: cut }
      // One end was cut before. All cuts are parallel, so the edge runs along a side of the triangle.
      const [e, o] = v.a !== v.b ? [v, w] : [w, v], other = o.a === o.b ? o.a : null
      if (other !== null && (other === e.a || other === e.b)) { const start = e.a === other ? e.b : e.a, si = s[ids.indexOf(start)], oi = s[ids.indexOf(other)]; return { a: start, b: other, t: (cut - si) / (oi - si), s: cut } }
      return { a: e.a, b: e.b, t: e.t, s: cut }
    }
  }
  return out
}
