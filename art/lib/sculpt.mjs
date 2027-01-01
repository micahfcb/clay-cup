/** Soft bodies: shapes as distances in space (below 0 is inside), melted together, then turned into a smooth skin (surface nets). */
import { Mesh, RELIEF, unit } from '../../src/scene/mesh.ts'

export const sphere = (c, r) => (p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r
export const egg = (c, r, turn = (v) => v) => (p) => { const q = turn([p[0] - c[0], p[1] - c[1], p[2] - c[2]]), k = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]), g = Math.hypot(q[0] / r[0] ** 2, q[1] / r[1] ** 2, q[2] / r[2] ** 2); return g < 1e-9 ? -Math.min(...r) : k * (k - 1) / g }
/** A round bar through points [x, y, z, radius]. */
export const limb = (points) => (p) => {
  let best = Infinity
  for (let i = 0; i + 1 < points.length; i++) { const a = points[i], b = points[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = Math.min(Math.max(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1), 0), 1); best = Math.min(best, Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t, p[2] - a[2] - d[2] * t) - a[3] - (b[3] - a[3]) * t) }
  return best
}
export const melt = (k, ...s) => (p) => { let d = s[0](p); for (let i = 1; i < s.length; i++) { const e = s[i](p), h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k / 4 } return d }
export const carve = (a, k, ...s) => (p) => { let d = a(p); for (const f of s) { const e = -f(p), h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.max(d, e) + h * h * k / 4 } return d }
/** box: [x0, y0, z0, x1, y1, z1]. size: edge of a cell. look(p, n) gives colour and surface. */
export function skin(shape, box, size, look) {
  const m = new Mesh(), n = [0, 1, 2].map((k) => Math.ceil((box[k + 3] - box[k]) / size) + 1), at = (i, j, k) => (k * n[1] + j) * n[0] + i, f = new Float32Array(n[0] * n[1] * n[2]), id = new Int32Array(f.length).fill(-1)
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) f[at(i, j, k)] = shape([box[0] + i * size, box[1] + j * size, box[2] + k * size])
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0
    for (let e = 0; e < 12; e++) { const axis = e >> 2, b = [(e & 1), (e >> 1) & 1], a = [0, 0, 0]; a[(axis + 1) % 3] = b[0]; a[(axis + 2) % 3] = b[1]; const q = [...a]; q[axis] = 1; const v = f[at(i + a[0], j + a[1], k + a[2])], w = f[at(i + q[0], j + q[1], k + q[2])]; if ((v < 0) === (w < 0)) continue; const t = v / (v - w); x += a[0] + (q[0] - a[0]) * t; y += a[1] + (q[1] - a[1]) * t; z += a[2] + (q[2] - a[2]) * t; c++ }
    if (!c) continue
    const p = [box[0] + (i + x / c) * size, box[1] + (j + y / c) * size, box[2] + (k + z / c) * size], h = size * .4, g = (a) => { const u = [...p], v = [...p]; u[a] += h; v[a] -= h; return shape(u) - shape(v) }, nor = unit([g(0), g(1), g(2)])
    const big = [0, 1, 2].reduce((a, b) => (Math.abs(nor[b]) > Math.abs(nor[a]) + .15 ? b : a), 1), t = big === 1 ? [p[0], p[2]] : big === 0 ? [p[2], p[1]] : [p[0], p[1]]
    id[at(i, j, k)] = m.point(p, nor, look(p, nor), [t[0] * RELIEF, t[1] * RELIEF])
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) for (let axis = 0; axis < 3; axis++) {
    const d = [0, 0, 0]; d[axis] = 1; const a = f[at(i, j, k)] < 0, b = f[at(i + d[0], j + d[1], k + d[2])] < 0; if (a === b) continue
    const u = [0, 0, 0], v = [0, 0, 0]; u[(axis + 1) % 3] = 1; v[(axis + 2) % 3] = 1
    const q = [id[at(i, j, k)], id[at(i - u[0], j - u[1], k - u[2])], id[at(i - u[0] - v[0], j - u[1] - v[1], k - u[2] - v[2])], id[at(i - v[0], j - v[1], k - v[2])]]; if (q.some((x) => x < 0)) continue
    if (a) m.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else m.idx.push(q[0], q[2], q[1], q[0], q[3], q[2])
  }
  return m
}
