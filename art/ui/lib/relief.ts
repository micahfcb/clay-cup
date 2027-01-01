/**
 * Draws flat made things (slabs, signs, letters) as a height map, and lights them like the scene:
 * low warm sun from the upper left, cool sky, a little warm bounce from below.
 */
import { clamp, fbm, mix, noise, print, smooth, type Print } from './noise.ts'
import { lin, shrink, type Pixels, type Rgb } from './png.ts'

export type Shape = (x: number, y: number) => number
export type Layer = {
  /** Distance to the edge in design pixels, negative inside. */
  d: Shape
  /** Raised when positive, pressed in when negative. */
  height: number
  /** Width of the rounded edge. */
  bevel: number
  mat?: 'clay' | 'brass' | 'wood' | 'glaze'
  color?: string | ((x: number, y: number) => Rgb)
  /** How far the edge wanders, as from a hand-cut slab. */
  wobble?: number
  /** Extra middle height, as in a pillow. */
  pillow?: number
  prints?: Print[]
  /** Strength of lumps and tool marks. */
  rough?: number
}
const L = (() => { const v = [-0.62, -0.56, 0.62], l = Math.hypot(...v); return v.map((a) => a / l) })()
const SUN: Rgb = [1.72, 1.36, 0.94], SKY: Rgb = [0.3, 0.37, 0.52], BOUNCE: Rgb = [0.24, 0.17, 0.11]

export function relief(w: number, h: number, layers: Layer[], opt: { scale?: number; ss?: number; seed?: number; shade?: number; ridge?: number } = {}): Pixels {
  const ss = opt.ss ?? 3, scale = (opt.scale ?? 1) * ss, seed = opt.seed ?? 1, ridge = opt.ridge ?? 4.4
  const W = Math.round(w * scale), H = Math.round(h * scale), n = W * H
  const z = new Float32Array(n), mat = new Int8Array(n).fill(-1), edge = new Float32Array(n)
  layers.forEach((l, li) => {
    const rough = l.rough ?? 1, wob = l.wobble ?? 1, clay = (l.mat ?? 'clay') === 'clay'
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = (i + 0.5) / scale, y = (j + 0.5) / scale
      let d = l.d(x, y)
      if (d > wob * 2) continue
      if (wob) d += (fbm(x / 34, y / 34, seed + li * 5) - 0.5) * 2.6 * wob + (noise(x / 7, y / 7, seed + li) - 0.5) * 0.7 * wob
      if (d > 0) continue
      const o = j * W + i, t = clamp(-d / l.bevel), round = Math.sqrt(1 - (1 - t) * (1 - t))
      let add = l.height * round + (l.pillow ?? 0) * (1 - Math.exp(d / (l.bevel * 2.4)))
      if (l.height < 0) add = l.height * smooth(0, 1, t)
      else if (l.mat === 'brass') add += (noise(x / 26, y / 1.1, seed) - 0.5) * 0.07 * t
      else if (l.mat === 'wood') add += (fbm(x / 90, y / 3.2, seed) - 0.5) * 1.3 * t * rough
      if (clay && l.height > 0) {
        add += (fbm(x / 44, y / 44, seed + 31) - 0.5) * 2.6 * rough * t
        // Strokes of a wooden tool.
        add += (noise(x / 46 + y / 90, y / 3.4 - x / 21, seed + 17) - 0.5) * 0.42 * rough * smooth(0.45, 0.7, noise(x / 70, y / 50, seed + 23))
        add += (noise(x / 1.5, y / 1.5, seed + 41) - 0.5) * 0.2 * rough
        const pit = noise(x / 4.2, y / 4.2, seed + 77); if (pit > 0.91) add -= (pit - 0.91) * 9 * rough
        if (l.prints) for (const p of l.prints) { const q = print(p, x, y, ridge); if (q) add += q * 0.4 * smooth(0.1, 0.8, t) }
      }
      z[o] += add; if (l.height > 0 || l.mat) mat[o] = li
      edge[o] = t
    }
  })
  const near = blur(z, W, H, Math.round(2.2 * scale)), far = blur(z, W, H, Math.round(9 * scale))
  const out = new Float32Array(n * 4), px = 1 / scale, shade = opt.shade ?? 1
  const steps = 26, reach = 46
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = j * W + i, zx = z[o]
    // Shade from the sun, with a soft edge that widens with distance.
    let lit = 1
    for (let s = 1; s <= steps; s++) {
      const t = reach * (s / steps) ** 1.5, a = Math.round(i + L[0] * t * scale), b = Math.round(j + L[1] * t * scale)
      if (a < 0 || b < 0 || a >= W || b >= H) break
      const over = z[b * W + a] - (zx + 0.25 + L[2] * t)
      const v = 0.5 - over / (0.5 + t * 0.16)
      if (v < lit) lit = v
      if (lit <= 0) break
    }
    lit = smooth(0, 1, clamp(lit))
    const occ = clamp(1 - Math.max(0, near[o] - zx) * 0.085 - Math.max(0, far[o] - zx) * 0.055, 0.25, 1)
    if (mat[o] < 0) {
      // The ground below: only the shade is kept.
      const k = clamp((1 - lit) * 0.5 + (1 - occ) * 0.75) * shade
      out[o * 4] = 0.035; out[o * 4 + 1] = 0.028; out[o * 4 + 2] = 0.045; out[o * 4 + 3] = k
      continue
    }
    const l = layers[mat[o]], x = (i + 0.5) * px, y = (j + 0.5) * px
    const at = (a: number, b: number) => z[clamp(b, 0, H - 1) * W + clamp(a, 0, W - 1)]
    let gx = (at(i + 1, j) - at(i - 1, j)) / (2 * px), gy = (at(i, j + 1) - at(i, j - 1)) / (2 * px)
    const lim = 2.6, gl = Math.hypot(gx, gy); if (gl > lim) { gx *= lim / gl; gy *= lim / gl }
    const nl = 1 / Math.hypot(gx, gy, 1), nx = -gx * nl, ny = -gy * nl, nz = nl
    const c: Rgb = typeof l.color === 'function' ? l.color(x, y) : lin(l.color ?? '#cdb896')
    const ndl = nx * L[0] + ny * L[1] + nz * L[2]
    const hx = L[0], hy = L[1], hz = L[2] + 1, hl = 1 / Math.hypot(hx, hy, hz), ndh = Math.max(0, (nx * hx + ny * hy + nz * hz) * hl)
    const up = 0.5 - 0.5 * ny
    const r: Rgb = [0, 0, 0]
    if (l.mat === 'brass') {
      // A mirror-like metal needs something to mirror: bright sky above left, dark ground below.
      const rx = 2 * nz * nx, ry = 2 * nz * ny, streak = (noise(x / 30, y / 0.8, seed + 3) - 0.5) * 0.16
      const m = clamp(0.5 - 0.62 * ry - 0.42 * rx + streak)
      const env = mix(0.08, 0.95, m * m * (3 - 2 * m)) + 2.2 * Math.pow(ndh, 46) * lit + 0.5 * Math.pow(ndh, 9) * lit
      const k = env * mix(0.45, 1, lit) * occ
      for (let q = 0; q < 3; q++) r[q] = c[q] * k * [1.12, 1, 0.9][q]
    } else {
      const wood = l.mat === 'wood', glaze = l.mat === 'glaze'
      const tone = wood ? 0.62 + 0.62 * fbm(x / 120, y / 2.6 + 3 * noise(x / 160, y / 40, seed), seed + 9) : 0.9 + 0.2 * fbm(x / 30, y / 30, seed + 51)
      const wrap = clamp((ndl + 0.18) / 1.18), spec = glaze ? 1.6 * Math.pow(ndh, 90) : wood ? 0.16 * Math.pow(ndh, 18) : 0.13 * Math.pow(ndh, 11)
      for (let q = 0; q < 3; q++) {
        const warm = [1.0, 0.86, 0.74][q], deep = mix(1, warm, (1 - wrap) * 0.6)
        const light = SUN[q] * wrap * lit * 0.62 + SKY[q] * mix(0.55, 1, up) * occ + BOUNCE[q] * (1 - up) * occ
        r[q] = c[q] * tone * light * deep * mix(0.86, 1, occ) + spec * lit * SUN[q] * 0.5
      }
    }
    out[o * 4] = r[0]; out[o * 4 + 1] = r[1]; out[o * 4 + 2] = r[2]; out[o * 4 + 3] = 1
  }
  return shrink(out, W, H, ss)
}

/** Two passes of a box blur. */
function blur(src: Float32Array, W: number, H: number, r: number) {
  let a = src
  for (let pass = 0; pass < 2; pass++) { a = line(a, W, H, r, 1, W); a = line(a, H, W, r, W, 1) }
  return a
}
function line(src: Float32Array, n: number, m: number, r: number, step: number, next: number) {
  const out = new Float32Array(src.length), k = 1 / (2 * r + 1)
  for (let j = 0; j < m; j++) {
    const o = j * next; let sum = src[o] * (r + 1)
    for (let i = 0; i < r; i++) sum += src[o + Math.min(i, n - 1) * step]
    for (let i = 0; i < n; i++) {
      sum += src[o + Math.min(i + r, n - 1) * step]; out[o + i * step] = sum * k
      sum -= src[o + Math.max(i - r, 0) * step]
    }
  }
  return out
}

/* ---------- Shapes ---------- */
export const box = (cx: number, cy: number, hw: number, hh: number, r: number): Shape => (x, y) => {
  const a = Math.abs(x - cx) - hw + r, b = Math.abs(y - cy) - hh + r
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r
}
export const disc = (cx: number, cy: number, r: number): Shape => (x, y) => Math.hypot(x - cx, y - cy) - r
export const ring = (cx: number, cy: number, r: number, t: number): Shape => (x, y) => Math.abs(Math.hypot(x - cx, y - cy) - r) - t
export const any = (...s: Shape[]): Shape => (x, y) => { let d = 1e9; for (const f of s) d = Math.min(d, f(x, y)); return d }
export const but = (a: Shape, b: Shape): Shape => (x, y) => Math.max(a(x, y), -b(x, y))
export type P = [number, number]
/** A rolled line through points, with round ends. */
export const coil = (pts: P[], t: number | ((k: number) => number)): Shape => {
  const total = pts.length - 1
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const big = typeof t === 'number' ? t : 60
  return (x, y) => {
    const far = Math.max(x0 - x, x - x1, y0 - y, y - y1)
    if (far > big + 12) return far - big
    let best = 1e9
    for (let i = 0; i < total; i++) {
      const [ax, ay] = pts[i], bx = pts[i + 1][0] - ax, by = pts[i + 1][1] - ay
      const k = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1))
      const d = Math.hypot(x - ax - bx * k, y - ay - by * k) - (typeof t === 'number' ? t : t((i + k) / total))
      if (d < best) best = d
    }
    return best
  }
}
export const arc = (cx: number, cy: number, r: number, from: number, to: number, ry = r, n = 28): P[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = (from + ((to - from) * i) / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + ry * Math.sin(a)] as P })
export const poly = (pts: P[], r = 0): Shape => (x, y) => {
  let d = 1e9, inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j], [bx, by] = pts[i], ex = bx - ax, ey = by - ay
    const k = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))
    d = Math.min(d, Math.hypot(x - ax - ex * k, y - ay - ey * k))
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
  }
  return (inside ? -d : d) - r
}
