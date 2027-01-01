export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export function hash(x: number, y: number, z = 0) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647 ^ 0x5bd1e995)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
/** Value noise, 0 to 1. */
export function noise(x: number, y: number, seed = 0) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  return mix(mix(hash(i, j, seed), hash(i + 1, j, seed), a), mix(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), a), b)
}
export const fbm = (x: number, y: number, seed = 0) => (noise(x, y, seed) * 4 + noise(x * 2.03, y * 2.03, seed + 7) * 2 + noise(x * 4.1, y * 4.1, seed + 13)) / 7
export function noise3(x: number, y: number, z: number, seed = 0) {
  const k = Math.floor(z), w = z - k, c = w * w * (3 - 2 * w)
  return mix(noise(x, y, seed + k * 57), noise(x, y, seed + (k + 1) * 57), c)
}

/** One pressed fingerprint: loops of fine ridges inside a soft oval, as a height between -1 and 1 and a dent. */
export type Print = { x: number; y: number; r: number; turn: number; seed: number; depth?: number }
export function print(p: Print, x: number, y: number, ridge: number): number {
  const c = Math.cos(p.turn), s = Math.sin(p.turn), dx = x - p.x, dy = y - p.y
  const u = (dx * c + dy * s) / p.r, v = (-dx * s + dy * c) / (p.r * 1.36)
  const d = u * u + v * v
  if (d > 1) return 0
  const wob = (noise(u * 2.2 + 5, v * 2.2, p.seed) - 0.5) * 1.1
  // Loops: an arch that bends around a core below the middle.
  const loop = Math.hypot(u * 1.15, (v > 0.15 ? (v - 0.15) * 0.42 : (v - 0.15) * 1.05)) + wob * 0.16
  const gone = smooth(0.34, 0.6, noise(u * 3.1, v * 3.1, p.seed + 3) + 0.22)
  return Math.sin((loop * p.r * 2 * Math.PI) / ridge) * smooth(1, 0.5, d) * gone * (p.depth ?? 1)
}
export function scatter(w: number, h: number, count: number, r: number, seed: number): Print[] {
  return Array.from({ length: count }, (_, i) => ({ x: hash(i, 1, seed) * w, y: hash(i, 2, seed) * h, r: r * (0.8 + hash(i, 3, seed) * 0.5), turn: hash(i, 4, seed) * 6.283, seed: seed + i * 11, depth: 0.55 + hash(i, 5, seed) * 0.45 }))
}
