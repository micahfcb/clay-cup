/**
 * Two football boots that lie crossed, with a badge where they meet. Seen from above they make a clear X.
 * Each boot is one skin from toe to heel, with a sole, studs, laces and a collar. The base lies at y 0.
 */
import type { Seat } from '../../../contract.ts'
import { emblemAt } from '../../emblems.ts'
import type { Colors } from '../../kit.ts'
import { ball, cross, dim, Mesh, tube, turned, type V3 } from '../../mesh.ts'

const TAU = Math.PI * 2, LONG = 1
/** A smooth line through [place, value] points. */
const line = (points: [number, number][]) => (x: number) => { let i = 0; while (i < points.length - 2 && points[i + 1][0] < x) i++; const [a, b] = [points[i], points[i + 1]], t = Math.min(Math.max((x - a[0]) / (b[0] - a[0]), 0), 1), k = t * t * (3 - 2 * t) * 0.5 + t * 0.5; return a[1] + (b[1] - a[1]) * k }
/** Seen from the side, for a boot of length 1 with its toe at 0. */
const top = line([[0, 0.1], [0.06, 0.145], [0.16, 0.168], [0.3, 0.182], [0.42, 0.205], [0.54, 0.25], [0.64, 0.3], [0.76, 0.312], [0.9, 0.325], [1, 0.335]])
const low = line([[0, 0.06], [0.08, 0.03], [0.25, 0.012], [0.55, 0.035], [0.75, 0.01], [1, 0.03]])
const wide = line([[0, 0.06], [0.08, 0.095], [0.25, 0.112], [0.45, 0.096], [0.62, 0.085], [0.85, 0.1], [1, 0.085]])
const bow = (x: number, k: number) => Math.sign(x) * Math.abs(x) ** k

/** In its own space: x from toe to heel, y up, z to the side. */
function boot(kit: Colors, fine: number): Mesh {
  const m = new Mesh(), nu = fine > 0.7 ? 20 : 14, nv = fine > 0.7 ? 26 : 18, same = kit.a.every((x, i) => Math.abs(x - kit.b[i]) < 0.02), other = same ? kit.trim : kit.b
  const at = (u: number, v: number): V3 => {
    const t = Math.min(Math.max(v, 0), 1), x = 0.5 - 0.5 * Math.cos(Math.PI * t), end = Math.sin(Math.PI * t) ** 0.42, a = u * TAU, c = (top(x) + low(x)) / 2, h = (top(x) - low(x)) / 2, y = bow(Math.sin(a), 0.85)
    return [x, c + y * h * (0.55 + 0.45 * end), bow(Math.cos(a), 0.85) * wide(x) * (t > 0.5 ? end ** 1.25 : end) * (1 - 0.22 * Math.max(y, 0) * (x > 0.4 ? 1 : 0.3))]
  }
  const paint = (u: number, v: number): V3 => {
    const x = 0.5 - 0.5 * Math.cos(Math.PI * v), h = Math.sin(u * TAU)
    if (kit.pattern === 'stripes') return Math.floor(x * 5 + 0.2) % 2 ? other : kit.a
    if (kit.pattern === 'halves') return x < 0.5 ? kit.a : other
    if (kit.pattern === 'hoop') return x > 0.3 && x < 0.56 ? other : kit.a
    if (kit.pattern === 'sash') return Math.abs(x - 0.46 - h * 0.1) < 0.12 ? other : kit.a
    return x > 0.85 ? other : kit.a
  }
  m.skin(nu, nv, at, { seams: true, look: (u, v) => ({ c: paint(u, v), gloss: 0.5 }), uv: (u, v) => [v * 1.5, u * 1.1] })
  // The sole stands out a little all around.
  m.skin(nu, nv, (u, v) => { const t = Math.min(Math.max(v, 0), 1), x = 0.5 - 0.5 * Math.cos(Math.PI * t), end = Math.sin(Math.PI * t) ** 0.36, a = u * TAU; return [0.5 + (x - 0.5) * 1.03, low(x) + 0.012 + bow(Math.sin(a), 0.6) * 0.034 * (0.3 + 0.7 * end), bow(Math.cos(a), 0.7) * (wide(x) + 0.014) * end] }, { look: () => ({ c: kit.mark, gloss: 0.55 }), uv: (u, v) => [v * 1.5, u] })
  const stud = turned([[0.036, 0.02], [0.03, -0.055], [0.02, -0.066], [0, -0.068]], fine > 0.7 ? 10 : 7, { c: kit.mark, gloss: 0.6 })
  for (const x of [0.13, 0.29, 0.44, 0.78, 0.92]) for (const s of [-1, 1]) m.place(stud, [x, low(x) - 0.02, s * wide(x) * 0.5])
  // Collar, tongue and laces.
  m.add(tube(Array.from({ length: 15 }, (_, i): V3 => { const a = (i / 14) * TAU, x = 0.79 + Math.cos(a) * 0.135; return [x, top(x) + 0.004, Math.sin(a) * 0.066] }), 0.024, 6, { c: other, gloss: 0.25 }, false))
  m.skin(12, 2, (u, v) => { const a = u * TAU, x = 0.79 + Math.cos(a) * 0.125 * (1 - v); return [x, top(x) + 0.016 - v * 0.004, Math.sin(a) * 0.06 * (1 - v)] }, { look: () => ({ c: dim(kit.mark, 0.16), gloss: 0 }), uv: (u, v) => [u * 0.3, v * 0.2] })
  // A tab at the heel.
  m.add(tube([[0.93, 0.325, 0], [0.97, 0.35, 0], [0.995, 0.32, 0], [0.985, 0.25, 0], [0.97, 0.2, 0]], 0.022, 6, { c: kit.trim, gloss: 0.4 }))
  for (let i = 0; i < 4; i++) { const x = 0.33 + i * 0.075, y = top(x), w = wide(x); m.add(tube([[x + 0.035, y - 0.075, w * 0.97], [x + 0.005, y - 0.012, w * 0.6], [x - 0.01, y + 0.014, 0], [x + 0.005, y - 0.012, -w * 0.6], [x + 0.035, y - 0.075, -w * 0.97]], 0.014, 5, { c: kit.pattern === 'plain' ? other : kit.trim, gloss: 0.3 })) }
  return m
}

export function crossed(seat: Seat, kit: Colors, fine: number): Mesh {
  const m = new Mesh(), one = boot(kit, fine), turn = 0.8
  for (const s of [-1, 1]) {
    // Side of the boot up, toe toward the camera, laces to the outside, so that the camera sees the uppers and not the soles.
    const toe: V3 = [s * Math.sin(turn), 0, Math.cos(turn)], up: V3 = [-s * Math.cos(turn), 0, Math.sin(turn)], x: V3 = [-toe[0], 0, -toe[2]], z = cross(x, up), high = s < 0 ? 0.13 : 0.3
    const way = (p: V3): V3 => [x[0] * p[0] + up[0] * p[1] + z[0] * p[2], z[1] * p[2], x[2] * p[0] + up[2] * p[1] + z[2] * p[2]]
    m.add(one, (p) => { const q = way([(p[0] - 0.53) * LONG, (p[1] - 0.13) * LONG, p[2] * LONG]); return [q[0], q[1] + high - 0.1 * (q[2] + 0.1), q[2] - 0.04] }, way)
  }
  // The badge lies where they cross and looks at the camera.
  const R = 0.135, edge = seat === 1 ? 8 : 0, lean = 0.42, nu = fine > 0.7 ? 40 : 24, C = Math.cos(lean), S = Math.sin(lean), coin = new Mesh()
  const rim: [number, number, number][] = [[0.9, -0.05, 1], [1.06, 0, 1], [1.08, 0.035, 1], [1, 0.062, 1], [0.9, 0.058, 1], [0.85, 0.036, 2], [0.5, 0.04, 2], [0, 0.044, 2]], nv = rim.length - 1
  coin.skin(nu, nv, (u, v) => { const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, a = u * TAU, step = TAU / 8, k = edge ? Math.min(Math.cos(step / 2) / Math.cos((((a % step) + step) % step) - step / 2) * 1.05, 1.035) : 1, r = (rim[i][0] + (rim[i + 1][0] - rim[i][0]) * f) * R * k; return [Math.cos(a) * r, rim[i][1] + (rim[i + 1][1] - rim[i][1]) * f, Math.sin(a) * r] }, {
    seams: true, part: (_u, v) => (rim[Math.min(Math.floor(v * nv), nv - 1)][2] - 1), look: (_u, v) => ({ c: rim[Math.min(Math.floor(v * nv), nv - 1)][2] === 2 ? kit.a : kit.mark, gloss: 0.5 }), uv: (_u, _v, p) => [p[0] * 1.4 + 5, p[2] * 1.4],
    em: (_u, _v, p, part) => (part ? emblemAt(kit.emblem, 0.5 + p[0] / (R * 1.72), 0.5 + p[2] / (R * 1.72)) : [0, 0]),
  })
  const tip = (p: V3): V3 => [p[0], p[1] * C - p[2] * S, p[1] * S + p[2] * C]
  m.add(coin, (p) => { const q = tip(p); return [q[0], q[1] + 0.385, q[2] - 0.05] }, tip)
  // Nothing may lie below the ground.
  let least = Infinity; for (let i = 1; i < m.pos.length; i += 3) least = Math.min(least, m.pos[i]); for (let i = 1; i < m.pos.length; i += 3) m.pos[i] -= least
  return m
}

/** A rosette for a round that was won: a pleated ring, the emblem, and two ribbons. It hangs on the blackboard and looks out. */
export function rosette(seat: Seat, kit: Colors, fine: number): Mesh {
  const m = new Mesh(), pleats = 16, per = fine > 0.7 ? 4 : 2, same = kit.a.every((x, i) => Math.abs(x - kit.b[i]) < 0.02), other = same ? kit.trim : kit.b, R = 0.25, mid = 0.3
  const octo = (a: number) => { const step = TAU / 8; return seat === 1 ? Math.min(Math.cos(step / 2) / Math.cos((((a % step) + step) % step) - step / 2) * 1.05, 1.035) : 1 }
  for (const s of [-1, 1]) m.skin(3, 6, (u, v) => { const y = mid - 0.1 - v * 0.24, x = s * (0.05 + v * 0.085) + (u - 0.5) * 0.115, cut = v > 0.9 ? Math.abs(u - 0.5) * -0.07 : 0; return [x, y + cut, 0.045 + 0.018 * Math.sin(v * 7 + s) - v * 0.02] }, { flip: true, look: (u) => ({ c: u > 0.3 && u < 0.7 ? kit.a : other, gloss: 0.25 }), uv: (u, v) => [u * 0.2, v * 0.4] })
  const line: [number, number, number][] = [[1, 0.02, 0], [0.98, 0.05, 0], [0.8, 0.07, 0], [0.62, 0.085, 0], [0.64, 0.1, 1], [0.6, 0.125, 1], [0.54, 0.12, 1], [0.51, 0.1, 2], [0, 0.11, 2]], nv = line.length - 1
  m.skin(pleats * per, nv, (u, v) => {
    const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, a = u * TAU, q = line[i][0] + (line[i + 1][0] - line[i][0]) * f, fold = q > 0.62 && line[i][2] === 0 ? Math.cos(a * pleats) * 0.02 * ((q - 0.55) / 0.45) : 0, r = q * R * (line[i][2] === 0 ? 1 + 0.02 * Math.cos(a * pleats) : 1) * octo(a)
    return [Math.cos(a) * r, mid + Math.sin(a) * r, line[i][1] + (line[i + 1][1] - line[i][1]) * f + fold]
  }, {
    seams: true, flip: true, part: (_u, v) => (line[Math.min(Math.floor(v * nv), nv - 1)][2] === 2 ? 1 : 0),
    look: (u, v) => { const zone = line[Math.min(Math.floor(v * nv), nv - 1)][2]; return { c: zone === 2 ? kit.a : zone === 1 ? kit.mark : Math.floor(u * pleats + 0.5) % 2 ? other : kit.a, gloss: zone ? 0.5 : 0.2 } },
    uv: (_u, _v, p) => [p[0] * 1.4, p[1] * 1.4], em: (_u, _v, p, part) => (part ? emblemAt(kit.emblem, 0.5 + p[0] / (R * 1.06), 0.5 - (p[1] - mid) / (R * 1.06)) : [0, 0]),
  })
  m.place(ball(0.02, 5, { c: kit.trim, gloss: 0.8, metal: 1 }), [0, mid + R * 1.02, 0.07])
  return m
}
