/** Small ray marcher for made things with real depth. Same sun, sky and clay as relief.ts. Camera: long lens, looking down a little. */
import { clamp, mix, noise, noise3, print, smooth, type Print } from './noise.ts'
import { lin, shrink, type Pixels, type Rgb } from './png.ts'

export type V = [number, number, number]
export type Mat = { color: string; kind?: 'clay' | 'bead' | 'brass' | 'felt' }
/** Nearest distance so far, and the material there. A scene calls `put` for each part. */
export class Field {
  d = 1e9; m = 0
  put(d: number, m: number) { if (d < this.d) { this.d = d; this.m = m } }
  /** Joins softly, as clay that was smeared together. */
  melt(d: number, m: number, k: number) {
    const h = clamp(0.5 + (0.5 * (this.d - d)) / k), v = mix(this.d, d, h) - k * h * (1 - h)
    if (d < this.d) this.m = m
    this.d = v
  }
}
export type Scene = { mats: Mat[]; map: (x: number, y: number, z: number, f: Field) => void; ground?: number; rough?: number }
const norm = (v: V): V => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l] }
const SUN: Rgb = [1.95, 1.54, 1.06], SKY: Rgb = [0.3, 0.37, 0.52], BOUNCE: Rgb = [0.26, 0.18, 0.11]

export function march(s: Scene, w: number, h: number, view: { cx?: number; cy?: number; span: number; pitch?: number; yaw?: number }, ss = 3, opt: { shade?: number; prints?: Print[] } = {}): Pixels {
  const W = w * ss, H = h * ss, out = new Float32Array(W * H * 4), f = new Field()
  const pitch = ((view.pitch ?? 18) * Math.PI) / 180, yaw = ((view.yaw ?? 0) * Math.PI) / 180, cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw)
  const turn = (v: V): V => [v[0] * cy + v[2] * sy, v[1], -v[0] * sy + v[2] * cy]
  const right = turn([1, 0, 0]), up = turn([0, cp, -sp]), dir = turn([0, -sp, -cp])
  const L = norm([right[0] * -0.62 + up[0] * 0.56 - dir[0] * 0.62, right[1] * -0.62 + up[1] * 0.56 - dir[1] * 0.62, right[2] * -0.62 + up[2] * 0.56 - dir[2] * 0.62])
  const at = (x: number, y: number, z: number) => { f.d = 1e9; s.map(x, y, z, f); return f.d }
  const ground = s.ground, mats = s.mats.map((m) => ({ ...m, c: lin(m.color) })), rough = s.rough ?? 1
  const px = view.span / H
  const shadow = (x: number, y: number, z: number) => {
    let k = 1, t = 0.03
    for (let i = 0; i < 40 && t < 5; i++) { const d = at(x + L[0] * t, y + L[1] * t, z + L[2] * t); k = Math.min(k, 0.5 + (0.5 * d) / (0.11 * t + 0.006)); if (k <= 0) return 0; t += clamp(d * 0.8, 0.015, 0.25) }
    return smooth(0, 1, clamp(k))
  }
  const open = (x: number, y: number, z: number, n: V) => { let o = 0, a = 1; for (let i = 1; i <= 5; i++) { const t = 0.045 * i * i * 0.6 + 0.01; o += (t - at(x + n[0] * t, y + n[1] * t, z + n[2] * t)) * a; a *= 0.72 } return clamp(1 - 1.15 * o, 0.12, 1) }
  const bump = (x: number, y: number, z: number) => (noise3(x * 7, y * 7, z * 7, 3) - 0.5) * 0.02 + (noise3(x * 90, y * 90, z * 90, 5) - 0.5) * 0.0016 + Math.sin((y + x * 0.35 + 0.12 * noise3(x * 5, y * 5, z * 5, 9)) * 150) * 0.0011 * smooth(0.56, 0.66, noise3(x * 3.4, y * 3.4, z * 3.4, 19))
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = (i + 0.5 - W / 2) * px + (view.cx ?? 0), b = (H / 2 - j - 0.5) * px + (view.cy ?? 0), o = (j * W + i) * 4
    let x = right[0] * a + up[0] * b - dir[0] * 6, y = right[1] * a + up[1] * b - dir[1] * 6, z = right[2] * a + up[2] * b - dir[2] * 6, t = 0, d = 1
    for (let n = 0; n < 150 && t < 13; n++) { d = at(x, y, z); if (d < 0.0012) break; const st = d * 0.82; x += dir[0] * st; y += dir[1] * st; z += dir[2] * st; t += st }
    if (d >= 0.004) {
      if (ground === undefined) continue
      const k = (6 * sp + b * cp - 0 - ground) // height above the ground at the start of the ray
      const gt = (right[1] * a + up[1] * b - dir[1] * 6 - ground) / -dir[1]; void k
      if (!(gt > 0)) continue
      const gx = right[0] * a + up[0] * b + dir[0] * (gt - 6), gz = right[2] * a + up[2] * b + dir[2] * (gt - 6)
      if (Math.hypot(gx, gz) > 6) continue
      const sh = shadow(gx, ground + 0.004, gz), oc = open(gx, ground, gz, [0, 1, 0])
      out[o] = 0.03; out[o + 1] = 0.025; out[o + 2] = 0.045; out[o + 3] = clamp((1 - sh) * 0.46 + (1 - oc) * 0.5) * (opt.shade ?? 1) * smooth(0, W * 0.2, Math.min(i, W - i)) * smooth(0, H * 0.05, H - j)
      continue
    }
    const m = mats[f.m], e = 0.0022, clay = !m.kind || m.kind === 'clay', g = clay ? (q: number, r: number, u: number) => at(q, r, u) + bump(q, r, u) * rough : at
    const n = norm([g(x + e, y, z) - g(x - e, y, z), g(x, y + e, z) - g(x, y - e, z), g(x, y, z + e) - g(x, y, z - e)])
    const lit = shadow(x + n[0] * 0.012, y + n[1] * 0.012, z + n[2] * 0.012), occ = open(x, y, z, n)
    const ndl = n[0] * L[0] + n[1] * L[1] + n[2] * L[2], hv = norm([L[0] - dir[0], L[1] - dir[1], L[2] - dir[2]]), ndh = Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2])
    const upn = n[1] * 0.5 + 0.5, ndv = clamp(-(n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2])), c = m.c
    for (let q = 0; q < 3; q++) {
      let v: number
      if (m.kind === 'brass') {
        const rn = 2 * -ndv, ry = dir[1] - rn * n[1] * 1, rx = (dir[0] - rn * n[0]) * right[0] + (dir[2] - rn * n[2]) * right[2]
        const e1 = clamp(0.5 + 0.55 * ry - 0.35 * rx + (noise(x * 4, y * 130) - 0.5) * 0.1)
        v = c[q] * (mix(0.07, 1.05, e1 * e1 * (3 - 2 * e1)) + 2.4 * Math.pow(ndh, 50) * lit + 0.4 * Math.pow(ndh, 8) * lit) * occ * [1.1, 1, 0.88][q]
      } else {
        const wrap = clamp((ndl + 0.2) / 1.2), bead = m.kind === 'bead'
        const tone = clay ? 0.9 + 0.2 * noise3(x * 4, y * 4, z * 4, 61) : 1
        v = c[q] * tone * (SUN[q] * wrap * lit * 0.66 + SKY[q] * mix(0.35, 1.05, upn) * occ + BOUNCE[q] * (1 - upn) * occ) * mix(1, [1.06, 0.88, 0.78][q], (1 - wrap) * 0.5)
        v += (bead ? 2.6 * Math.pow(ndh, 220) + 0.1 * Math.pow(1 - ndv, 3) : m.kind === 'felt' ? 0.05 * Math.pow(1 - ndv, 2) : 0.1 * Math.pow(ndh, 10)) * lit * SUN[q] * 0.6
        // A cool edge that lifts it from the background.
        v += Math.pow(1 - ndv, 3.2) * SKY[q] * 0.5 * occ * upn
      }
      out[o + q] = v
    }
    out[o + 3] = 1
  }
  return shrink(out, W, H, ss)
}
void (0 as unknown as typeof print)

/* ---------- Parts. Each returns a distance. ---------- */
export const ball = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number) => Math.hypot(x - cx, y - cy, z - cz) - r
export const egg = (x: number, y: number, z: number, cx: number, cy: number, cz: number, a: number, b: number, c: number) => {
  const X = x - cx, Y = y - cy, Z = z - cz, k0 = Math.hypot(X / a, Y / b, Z / c), k1 = Math.hypot(X / (a * a), Y / (b * b), Z / (c * c))
  return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1
}
/** A rolled piece from A to B, which may get thinner. */
export const roll = (x: number, y: number, z: number, A: V, B: V, r: number, r2 = r) => {
  const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], t = clamp(((x - A[0]) * bx + (y - A[1]) * by + (z - A[2]) * bz) / (bx * bx + by * by + bz * bz))
  return Math.hypot(x - A[0] - bx * t, y - A[1] - by * t, z - A[2] - bz * t) - mix(r, r2, t)
}
/** An upright can with round edges. */
export const can = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number, h: number, e: number) => {
  const a = Math.hypot(x - cx, z - cz) - r + e, b = Math.abs(y - cy) - h + e
  return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - e
}
export const brick = (x: number, y: number, z: number, cx: number, cy: number, cz: number, a: number, b: number, c: number, e: number) => {
  const X = Math.abs(x - cx) - a + e, Y = Math.abs(y - cy) - b + e, Z = Math.abs(z - cz) - c + e
  return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - e
}
export const hoop = (x: number, y: number, z: number, cx: number, cy: number, cz: number, R: number, r: number, axis: 0 | 1 | 2) => {
  const X = x - cx, Y = y - cy, Z = z - cz, [u, v, w] = axis === 0 ? [Y, Z, X] : axis === 1 ? [X, Z, Y] : [X, Y, Z]
  return Math.hypot(Math.hypot(u, v) - R, w) - r
}
const PHI = (1 + Math.sqrt(5)) / 2
const FIVES: V[] = [], SIXES: V[] = []
for (const a of [-1, 1]) for (const b of [-1, 1]) {
  FIVES.push(norm([0, a, b * PHI]), norm([a, b * PHI, 0]), norm([b * PHI, 0, a]))
  SIXES.push(norm([0, a / PHI, b * PHI]), norm([a / PHI, b * PHI, 0]), norm([b * PHI, 0, a / PHI]))
  for (const c of [-1, 1]) SIXES.push(norm([a, b, c]))
}
/** A classic soccer ball: 12 pentagons, 20 hexagons. Returns whether the nearest panel is a pentagon, and the distance to the seam. */
export function panels(n: V): { five: boolean; seam: number } {
  let a = -1, b = -1, five = false
  const look = (list: V[], k: number, is: boolean) => { for (const c of list) { const v = (n[0] * c[0] + n[1] * c[1] + n[2] * c[2]) * k; if (v > a) { b = a; a = v; five = is } else if (v > b) b = v } }
  // The pentagon planes lie a little farther out than the hexagon planes.
  look(FIVES, 1, true); look(SIXES, 2.3274 / 2.2673, false)
  return { five, seam: a - b }
}
export { norm }
