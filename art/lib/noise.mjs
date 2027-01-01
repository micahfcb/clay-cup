/** Seeded random numbers and smooth noise. Everything in art/ is repeatable. */
export function random(seed) {
  let s = seed >>> 0
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const fade = (t) => t * t * (3 - 2 * t)
/** Value noise from -1 to 1. With `period` it repeats in x and y. */
export function noise(x, y, z = 0, period = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), w = fade(z - Z)
  const wrap = period ? (n) => ((n % period) + period) % period : (n) => n
  const at = (i, j, k) => hash(wrap(X + i), wrap(Y + j), Z + k)
  const mix = (a, b, t) => a + (b - a) * t
  const plane = (k) => mix(mix(at(0, 0, k), at(1, 0, k), u), mix(at(0, 1, k), at(1, 1, k), u), v)
  return (w === 0 ? plane(0) : mix(plane(0), plane(1), w)) * 2 - 1
}
export function fbm(x, y, z, octaves, period = 0) {
  let sum = 0, a = .5, f = 1
  for (let i = 0; i < octaves; i++) { sum += a * noise(x * f, y * f, z * f + i * 17, period * f); a *= .5; f *= 2 }
  return sum
}
export const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
