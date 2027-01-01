/** What explains a move: clay arrows, and the coach's hand that shows a hint. */
import { Group, Mesh, Vector3, type BufferGeometry, type ShaderMaterial } from 'three'
import { asset } from './assets.ts'
import { clamp, easeInOut } from './clock.ts'
import { geometry, loadMeshes } from './geometry.ts'
import type { Shared } from './ground.ts'
import { linear, Mesh as Clay, tube, type V3 } from './mesh.ts'
import { clay } from './shade.ts'

const GO = { c: linear('#3fa7c4'), gloss: 0.5 }, TAKE = { c: linear('#e5542f'), gloss: 0.5 }, FAINT = { c: linear('#6f878c'), gloss: 0.3 }
/** A rolled arrow along stops. Captures go over the piece in between. A faint one only shows how a piece would go. */
export function arrow(stops: Vector3[], take: boolean, upright = false, thick = 1, faint = false): Clay {
  const look = faint ? FAINT : take ? TAKE : GO; if (faint) thick *= 0.6
  const m = new Clay(), points: V3[] = [], high = take ? 0.78 : 0.34, start = Math.min(0.42, 0.5 / Math.max(stops[0].distanceTo(stops[1] ?? stops[0]), 0.1))
  for (let i = 0; i + 1 < stops.length; i++) for (let k = i ? 1 : 0; k <= 14; k++) { const t = (i === 0 ? start : 0) + (1 - (i === 0 ? start : 0)) * (k / 14), a = stops[i], b = stops[i + 1], last = i + 2 === stops.length; const off = 0.1 + high * Math.sin(Math.PI * clamp(t, 0, last ? 0.96 : 1)) + (i === 0 ? 0.3 * (1 - t) : 0); points.push([a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + (upright ? 0 : off), a.z + (b.z - a.z) * t + (upright ? off : 0)]) }
  const n = points.length, head = 5
  m.add(tube(points.slice(0, n - head + 1), (t) => (0.06 + 0.012 * Math.sin(t * 9)) * thick, 8, look))
  return m.add(tube(points.slice(n - head), (t) => 0.17 * thick * (1 - t) + 0.012, 10, look))
}

export type Help = { root: Group; /** `upright`: in front of a standing board. */ arrows(moves: { stops: Vector3[]; take: boolean; faint?: boolean }[], upright?: boolean): void; hand(path: Vector3[] | null, upright?: boolean): void; step(time: number): boolean; dispose(): void }
export async function createHelp(shared: Shared): Promise<Help> {
  const [g] = await loadMeshes(asset('models/hand.bin')), skin: ShaderMaterial = clay({ kind: 'scenery', relief: shared.clay, rough: [0.8, 0.5] }), root = new Group(), hand = new Mesh(g, skin), lines = new Mesh(undefined as unknown as BufferGeometry, skin)
  lines.geometry = geometry(arrow([new Vector3(), new Vector3(1, 0, 1)], false)); hand.visible = lines.visible = false; hand.frustumCulled = lines.frustumCulled = false; root.add(hand, lines)
  let way: Vector3[] | null = null, from = 0, time = 0, front = false
  return {
    root,
    arrows(moves, upright) { moves = moves.filter((m) => m.stops.length > 1); lines.visible = moves.length > 0; if (!moves.length) return; const all = new Clay(); for (const m of moves) all.add(arrow(m.stops, m.take, upright, 1, m.faint)); lines.geometry.dispose(); lines.geometry = geometry(all) },
    hand(path, upright = false) { front = upright; hand.rotation.x = upright ? 0.95 : 0; const same = path && way && path.length === way.length && path.every((p, i) => p.distanceToSquared(way![i]) < 1e-4); if (same) return; way = path?.length ? path : null; from = time; hand.visible = !!way },
    step(now) {
      time = now; if (!way) return lines.visible
      // Tap the piece, travel along the stops, rest, again.
      const legs = way.length - 1, loop = 0.7 + legs * 0.75 + 0.7, t = (now - from) % loop, leg = clamp((t - 0.7) / 0.75, 0, legs), i = Math.min(Math.floor(leg), Math.max(legs - 1, 0)), k = easeInOut(clamp(leg - i)), a = way[i], b = way[Math.min(i + 1, legs)]
      const tap = t < 0.7 ? Math.abs(Math.sin((t / 0.7) * Math.PI * 2)) * 0.22 : 0.12 + 0.3 * Math.sin(Math.PI * k); hand.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + (front ? 0 : 0.38 + tap), a.z + (b.z - a.z) * k + (front ? 0.38 + tap : 0)); hand.scale.setScalar(clamp((now - from) * 6, 0.01, 1)); return true
    },
    dispose() { g.dispose(); lines.geometry.dispose(); skin.dispose() },
  }
}
