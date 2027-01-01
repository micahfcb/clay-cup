/**
 * Where the balls lie in a hollow. Each new ball rolls to the lowest free place, so a heap looks real and no ball has to
 * move when another one comes. The places are the same in every match.
 */
import { RADIUS } from './ball.ts'
import { BEACH, middle, rim, sand } from './layout.ts'

type Spot = [x: number, y: number, z: number]
const R = RADIUS, ROUND = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * 6.2832), Math.sin((i / 8) * 6.2832)])
/** Lowest height of the middle of a ball at a place, when only the sand carries it. */
function floor(x: number, z: number): number {
  let y = sand(x, z) + R
  for (const k of [0.5, 0.85]) for (const [c, s] of ROUND) y = Math.max(y, sand(x + c * R * k, z + s * R * k) + R * Math.sqrt(1 - k * k))
  return y
}
function fill(cell: number, count: number): Spot[] {
  const store = cell === 6 || cell === 13, [cx, cz] = middle(cell), w = store ? BEACH.store.w : BEACH.pit[0], d = store ? BEACH.store.d : BEACH.pit[1], step = 0.045, places: Spot[] = [], out: Spot[] = []
  for (let z = -d; z <= d; z += step) for (let x = -w; x <= w; x += step) if (rim(cell, cx + x, cz + z) < (store ? 0.8 : 0.72)) places.push([cx + x, floor(cx + x, cz + z), cz + z])
  for (let n = 0; n < count; n++) {
    let best: Spot = [cx, R, cz], cost = Infinity
    for (const [x, y0, z] of places) {
      let y = y0
      for (const b of out) { const q = (x - b[0]) ** 2 + (z - b[2]) ** 2, touch = 4 * R * R * 1.02; if (q < touch) y = Math.max(y, b[1] + Math.sqrt(touch - q)) }
      // A little disorder, and in the goal the balls gather in the near half first, where nothing covers them.
      const e = y + 0.05 * Math.hypot((x - cx) / w, (z - cz) / d) + 0.035 * Math.sin(x * 37 + n * 2.1 + cell) * Math.cos(z * 31 - n + cell * 2) + (store ? 0.06 * Math.abs(z - cz - 0.45) : 0)
      if (e < cost) { cost = e; best = [x, y, z] }
    }
    out.push(best)
  }
  return out
}
const heaps = new Map<number, Spot[]>()
/** Place of the base of a ball. `n` counts from 0. */
export function spot(cell: number, n: number): Spot {
  const store = cell === 6 || cell === 13; let h = heaps.get(cell); if (!h) heaps.set(cell, (h = fill(cell, store ? 48 : 18)))
  const s = h[Math.min(n, h.length - 1)]; return [s[0], s[1] - R + Math.max(0, n - h.length + 1) * 0.1, s[2]]
}
/** Finds all places while the ground loads, one hollow at a time, so that no move has to wait for them. */
export async function heapUp() { for (let c = 0; c < 14; c++) if (!heaps.has(c)) { spot(c, 0); await new Promise((done) => setTimeout(done)) } }
