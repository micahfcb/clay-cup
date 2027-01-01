/**
 * Baked light: for a list of points, how much of the sun and of the sky each of them sees. Uses a tree of boxes and all
 * processor cores. `bake(mesh, points, normals, options)` gives { sun, sky }, each 0 to 1 per point.
 */
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { random } from './noise.mjs'

const shared = (a, T) => { const o = new T(new SharedArrayBuffer(a.length * T.BYTES_PER_ELEMENT)); o.set(a); return o }

function tree(pos, idx) {
  const n = idx.length / 3, mid = new Float32Array(n * 3), order = Uint32Array.from({ length: n }, (_, i) => i), boxes = [], nodes = []
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) mid[i * 3 + k] = (pos[idx[i * 3] * 3 + k] + pos[idx[i * 3 + 1] * 3 + k] + pos[idx[i * 3 + 2] * 3 + k]) / 3
  const build = (from, to) => {
    const id = nodes.length / 2, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; nodes.push(0, 0)
    for (let i = from; i < to; i++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) { const v = pos[idx[order[i] * 3 + c] * 3 + k]; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v }
    boxes.push(...b)
    if (to - from <= 4) { nodes[id * 2] = from; nodes[id * 2 + 1] = -(to - from); return id }
    const axis = [0, 1, 2].reduce((a, k) => (b[k + 3] - b[k] > b[a + 3] - b[a] ? k : a), 0)
    order.subarray(from, to).sort((x, y) => mid[x * 3 + axis] - mid[y * 3 + axis])
    const half = (from + to) >> 1; build(from, half); nodes[id * 2] = build(half, to); nodes[id * 2 + 1] = 1
    return id
  }
  build(0, n)
  const tri = new Float32Array(n * 9); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) tri[i * 9 + c * 3 + k] = pos[idx[order[i] * 3 + c] * 3 + k]
  return { boxes: shared(boxes, Float32Array), nodes: shared(nodes, Int32Array), tri: shared(tri, Float32Array) }
}
const stack = new Int32Array(128)
function blocked({ boxes, nodes, tri }, ox, oy, oz, dx, dy, dz, far) {
  const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); let top = 0; stack[top++] = 0
  while (top) {
    const i = stack[--top], b = i * 6, x0 = (boxes[b] - ox) * ix, x1 = (boxes[b + 3] - ox) * ix, y0 = (boxes[b + 1] - oy) * iy, y1 = (boxes[b + 4] - oy) * iy, z0 = (boxes[b + 2] - oz) * iz, z1 = (boxes[b + 5] - oz) * iz
    if (Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0) > Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), far)) continue
    const a = nodes[i * 2], c = nodes[i * 2 + 1]
    if (c > 0) { stack[top++] = a; stack[top++] = i + 1; continue }
    for (let t = a * 9, end = (a - c) * 9; t < end; t += 9) {
      const e1x = tri[t + 3] - tri[t], e1y = tri[t + 4] - tri[t + 1], e1z = tri[t + 5] - tri[t + 2], e2x = tri[t + 6] - tri[t], e2y = tri[t + 7] - tri[t + 1], e2z = tri[t + 8] - tri[t + 2]
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue
      const inv = 1 / det, tx = ox - tri[t], ty = oy - tri[t + 1], tz = oz - tri[t + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue
      const d = (e2x * qx + e2y * qy + e2z * qz) * inv; if (d > 1e-4 && d < far) return true
    }
  }
  return false
}
if (!isMainThread && workerData?.bake) {
  const { t, points, normals, sun, sky, o } = workerData
  const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l) }, K = unit(o.key), A = unit(Math.abs(K[1]) < .9 ? [K[2], 0, -K[0]] : [0, K[2], -K[1]]), B = [K[1] * A[2] - K[2] * A[1], K[2] * A[0] - K[0] * A[2], K[0] * A[1] - K[1] * A[0]]
  parentPort.on('message', ([from, to]) => {
    const rand = random(from + 1)
    for (let i = from; i < to; i++) {
      const nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2], x = points[i * 3] + nx * o.lift, y = points[i * 3 + 1] + ny * o.lift, z = points[i * 3 + 2] + nz * o.lift, turn = rand() * 6.2832
      let hit = 0
      if (nx * K[0] + ny * K[1] + nz * K[2] > -.05) for (let s = 0; s < o.suns; s++) { const r = Math.sqrt((s + .5) / o.suns) * o.wide, a = s * 2.39996 + turn, p = Math.cos(a) * r, q = Math.sin(a) * r; if (!blocked(t, x, y, z, K[0] + A[0] * p + B[0] * q, K[1] + A[1] * p + B[1] * q, K[2] + A[2] * p + B[2] * q, 60)) hit++ }
      sun[i] = hit / o.suns
      const ax = Math.abs(ny) < .9 ? nz : 0, ay = Math.abs(ny) < .9 ? 0 : -nz, az = Math.abs(ny) < .9 ? -nx : ny, al = Math.hypot(ax, ay, az), ux = ax / al, uy = ay / al, uz = az / al, wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux
      let open = 0
      for (let s = 0; s < o.skies; s++) { const r = Math.sqrt((s + .5) / o.skies), a = s * 2.39996 + turn, p = Math.cos(a) * r, q = Math.sin(a) * r, h = Math.sqrt(1 - r * r); if (!blocked(t, x, y, z, ux * p + wx * q + nx * h, uy * p + wy * q + ny * h, uz * p + wz * q + nz * h, o.far)) open++ }
      sky[i] = open / o.skies
    }
    parentPort.postMessage(to - from)
  })
}
export async function bake(mesh, points, normals, options) {
  const o = { key: [0, 1, 0], wide: .035, suns: 24, skies: 48, far: 3, lift: .004, ...options }, n = points.length / 3, t = tree(mesh.pos, mesh.idx)
  const data = { bake: true, t, points: shared(points, Float32Array), normals: shared(normals, Float32Array), sun: shared(new Float32Array(n), Float32Array), sky: shared(new Float32Array(n), Float32Array), o }
  const step = 4000; let next = 0, done = 0
  await new Promise((ok, no) => { for (let w = 0; w < Math.max(2, availableParallelism() - 3); w++) { const worker = new Worker(new URL(import.meta.url), { workerData: data }); const give = () => { if (next < n) { worker.postMessage([next, Math.min(next + step, n)]); next += step } else worker.terminate() }; worker.on('message', (k) => { done += k; give(); if (done >= n) ok() }); worker.on('error', no); give() } })
  return { sun: data.sun, sky: data.sky }
}
