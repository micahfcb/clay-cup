/** What explains a move: clay arrows, and the coach's hand that shows a hint. */
import { Group, Mesh, Vector3, type BufferGeometry, type ShaderMaterial } from 'three'
import { asset } from './assets.ts'
import { clamp, easeInOut } from './clock.ts'
import { geometry, loadMeshes } from './geometry.ts'
import type { Shared } from './ground.ts'
import { linear, Mesh as Clay, tube, type V3 } from './mesh.ts'
import { clay } from './shade.ts'

const GO = { c: linear('#3fa7c4'), gloss: 0.5 }, TAKE = { c: linear('#e5542f'), gloss: 0.5 }
/** A rolled arrow along stops. Captures go over the piece in between. */
function arrow(stops: Vector3[], take: boolean): Clay {
  const m = new Clay(), points: V3[] = [], high = take ? 0.78 : 0.34, start = 0.42
  for (let i = 0; i + 1 < stops.length; i++) for (let k = i ? 1 : 0; k <= 14; k++) { const t = (i === 0 ? start : 0) + (1 - (i === 0 ? start : 0)) * (k / 14), a = stops[i], b = stops[i + 1], last = i + 2 === stops.length; points.push([a.x + (b.x - a.x) * t, 0.1 + high * Math.sin(Math.PI * clamp(t, 0, last ? 0.96 : 1)) + (i === 0 ? 0.3 * (1 - t) : 0), a.z + (b.z - a.z) * t]) }
  const n = points.length, head = 5
  m.add(tube(points.slice(0, n - head + 1), (t) => 0.06 + 0.012 * Math.sin(t * 9), 8, take ? TAKE : GO))
  return m.add(tube(points.slice(n - head), (t) => 0.17 * (1 - t) + 0.012, 10, take ? TAKE : GO))
}

export type Help = { root: Group; arrows(moves: { stops: Vector3[]; take: boolean }[]): void; hand(path: Vector3[] | null): void; step(time: number): boolean; dispose(): void }
export async function createHelp(shared: Shared): Promise<Help> {
  const [g] = await loadMeshes(asset('models/hand.bin')), skin: ShaderMaterial = clay({ kind: 'scenery', relief: shared.clay, rough: [0.8, 0.5] }), root = new Group(), hand = new Mesh(g, skin), lines = new Mesh(undefined as unknown as BufferGeometry, skin)
  lines.geometry = geometry(arrow([new Vector3(), new Vector3(1, 0, 1)], false)); hand.visible = lines.visible = false; hand.frustumCulled = lines.frustumCulled = false; root.add(hand, lines)
  let way: Vector3[] | null = null, from = 0, time = 0
  return {
    root,
    arrows(moves) { lines.visible = moves.length > 0; if (!moves.length) return; const all = new Clay(); for (const m of moves) if (m.stops.length > 1) all.add(arrow(m.stops, m.take)); lines.geometry.dispose(); lines.geometry = geometry(all) },
    hand(path) { const same = path && way && path.length === way.length && path.every((p, i) => p.distanceToSquared(way![i]) < 1e-4); if (same) return; way = path?.length ? path : null; from = time; hand.visible = !!way },
    step(now) {
      time = now; if (!way) return lines.visible
      // Tap the piece, travel along the stops, rest, again.
      const legs = way.length - 1, loop = 0.7 + legs * 0.75 + 0.7, t = (now - from) % loop, leg = clamp((t - 0.7) / 0.75, 0, legs), i = Math.min(Math.floor(leg), Math.max(legs - 1, 0)), k = easeInOut(clamp(leg - i)), a = way[i], b = way[Math.min(i + 1, legs)]
      const tap = t < 0.7 ? Math.abs(Math.sin((t / 0.7) * Math.PI * 2)) * 0.22 : 0.12 + 0.3 * Math.sin(Math.PI * k); hand.position.set(a.x + (b.x - a.x) * k, 0.38 + tap, a.z + (b.z - a.z) * k); hand.scale.setScalar(clamp((now - from) * 6, 0.01, 1)); return true
    },
    dispose() { g.dispose(); lines.geometry.dispose(); skin.dispose() },
  }
}
