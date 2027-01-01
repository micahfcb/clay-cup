/** Flat shapes as distances: below 0 is inside. Units are free. Used for the emblems. */
export const circle = (x, y, r) => (px, py) => Math.hypot(px - x, py - y) - r
export const oval = (x, y, a, b, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn); return (px, py) => { const u = (px - x) * c + (py - y) * s, v = -(px - x) * s + (py - y) * c, k = Math.hypot(u / a, v / b); return (k - 1) * Math.min(a, b) * (k < 1 ? 1 : Math.max(1, Math.hypot(u, v) / k / Math.min(a, b))) } }
/** A line through points [x, y, radius], with round ends and changing width. */
export const stroke = (points) => (px, py) => {
  let best = Infinity
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay, ar] = points[i], [bx, by, br] = points[i + 1], dx = bx - ax, dy = by - ay, t = Math.min(Math.max(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0), 1)
    best = Math.min(best, Math.hypot(px - ax - dx * t, py - ay - dy * t) - ar - (br - ar) * t)
  }
  return best
}
/** Smooth curve through points [x, y, radius]. */
export const curve = (points, closed = false, steps = 10) => stroke(through(points, closed, steps))
export function through(points, closed = false, steps = 10) {
  const n = points.length, out = [], at = (i) => points[closed ? (i + n) % n : Math.min(Math.max(i, 0), n - 1)]
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let s = 0; s < steps; s++) {
    const t = s / steps, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    out.push(b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)))
  }
  out.push(at(closed ? 0 : n - 1)); return out
}
export const polygon = (points) => (px, py) => {
  let best = Infinity, inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[j], [bx, by] = points[i], dx = bx - ax, dy = by - ay, t = Math.min(Math.max(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0), 1)
    best = Math.min(best, Math.hypot(px - ax - dx * t, py - ay - dy * t))
    if ((ay > py) !== (by > py) && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside
  }
  return inside ? -best : best
}
export const blob = (points, steps = 8) => polygon(through(points, true, steps))
export const ring = (x, y, r, w) => (px, py) => Math.abs(Math.hypot(px - x, py - y) - r) - w
export const join = (...s) => (x, y) => { let d = Infinity; for (const f of s) d = Math.min(d, f(x, y)); return d }
export const cut = (a, ...s) => (x, y) => { let d = a(x, y); for (const f of s) d = Math.max(d, -f(x, y)); return d }
export const both = (a, b) => (x, y) => Math.max(a(x, y), b(x, y))
export const grow = (a, r) => (x, y) => a(x, y) - r
