/** Nine men's morris on a quiet rooftop court: clear lines and points, and a tray beside it for who waits. */
import { type BufferAttribute, type BufferGeometry, Group, Mesh } from 'three'
import type { Cell, Piece, Seat } from '../../../contract.ts'
import { asset, loadTexture } from '../../assets.ts'
import { loadMeshes } from '../../geometry.ts'
import type { Ground, Pose, Shared } from '../../ground.ts'
import type { Colors } from '../../kit.ts'
import { dim, linear, type V3 } from '../../mesh.ts'
import { clay, type Light } from '../../shade.ts'
import { point, ROOF, waiting } from './layout.ts'
import { pieces } from './pieces.ts'

export { pieces }
export const light: Light = {
  key: ROOF.key, keyColor: [3.1, 2.45, 1.7], sky: [0.46, 0.52, 0.8], bounce: [0.36, 0.3, 0.28], front: [0.34, 0.32, 0.36], rim: [0.7, 0.6, 0.55], haze: [0.5, 0.46, 0.5],
  shadeTint: [0.96, 0.97, 1.08], lightTint: [1.06, 0.99, 0.92], grade: [1.08, 1.06, 0.24, 0.62],
}
const CLAY = linear('#614d3d')
const BENCH = 24, CELLS: Cell[] = Array.from({ length: 42 }, (_, i) => i)

export async function open(shared: Shared): Promise<Ground> {
  const [meshes, baked] = await Promise.all([loadMeshes(asset('models/morris.bin')), loadTexture('textures/morris.webp', { sharp: 4, down: true })])
  const root = new Group(), floor = clay({ kind: 'floor', relief: shared.asphalt, rough: [0.45, 0.3] }), things = clay({ kind: 'scenery', relief: shared.clay, rough: [0.6, 0.35] })
  root.add(new Mesh(meshes[0], floor), new Mesh(meshes[1], things), new Mesh(meshes[2], things)); for (const m of root.children) { m.matrixAutoUpdate = false; m.frustumCulled = false }

  /* ---------- The edges of the trays in kit colours ---------- */
  const color = meshes[2].getAttribute('color') as BufferAttribute, zones = Uint8Array.from(color.array as Float32Array, (v) => Math.round(Math.sqrt(v) * 255)); let turned = false
  function wear(kits: Colors[]) {
    const table = [0, 1].map((side): V3[] => { const a = dim((kits[turned ? 1 - side : side] ?? kits[0]).a, 0.66); return [a, a, a, a, CLAY] })
    for (let i = 0; i < color.count; i++) { const side = Math.round(zones[i * 3 + 1] / 60), to = table[side][Math.round(zones[i * 3] / 60)], k = zones[i * 3 + 2] / 127.5; color.setXYZ(i, to[0] * k, to[1] * k, to[2] * k) }
    color.needsUpdate = true
  }
  /** Seat 0 waits on the left. On a turned board the sides change, but the decks stay. */
  const side = (seat: number) => ((seat === 0) !== turned ? -1 : 1), wait = (cell: Cell) => { const seat = cell < BENCH + 9 ? 0 : 1; return waiting(side(seat), (cell - BENCH) % 9) }
  /** Cells where somebody stands. Marks there are wider than the round foot, because it would cover them. */
  let stands = new Set<Cell>(), known: readonly Piece[] | null = null
  const meet = (all: readonly Piece[]) => { if (all !== known) { known = all; stands = new Set(all.map((p) => p.cell)) } }
  return {
    id: 'morris', root, light, baked, field: ROOF.field, floors: [floor], pieces, size: 0.47, full: 9, cells: CELLS,
    frame: { half: [6.35, 4.5], top: 0.55, pitch: ROOF.pitch, fill: 0.965, angle: 11, shift: 0 }, focus: [0, 0, 7.2, 15],
    at(cell, out) { if (cell < BENCH) { const [x, z] = point(cell); return out.set(x, 0, z) } const [x, z] = wait(cell), s = turned ? -1 : 1; return out.set(x * s, 0, z * s) },
    spot: (cell) => (cell >= BENCH ? 0.42 : stands.has(cell) ? 0.62 : 0.5),
    pose(p: Piece, all: readonly Piece[], out: Pose) {
      meet(all)
      const half = turned ? Math.PI : 0
      if (p.cell < BENCH) { const [x, z] = point(p.cell); out.pos.set(x, 0, z); out.yaw = half + (turned ? 1 : -1) * x * 0.07 + 0.12 * Math.sin(p.id * 7.7); out.size = 1.12; return }
      const [x, z] = wait(p.cell); out.pos.set(x, 0, z); out.still = true; out.size = ROOF.small; out.yaw = -Math.sign(x) * 0.42 + 0.15 * Math.sin(p.id * 5.1)
    },
    dress(kits, flip) { turned = flip; wear(kits) },
    pace: { drop: { long: 0.5, next: 0.52, high: 1.3 } },
    rest: (seat: Seat, n, out) => { const [x, z] = waiting(side(seat), n); return out.set(x, 0, z) },
    show: [...[0, 1, 9, 12, 16].map((cell, i) => ({ kind: 'player', seat: 0 as Seat, cell, id: i })), ...[4, 10, 14, 19, 22].map((cell) => ({ kind: 'player', seat: 1 as Seat, cell })), ...[28, 29, 30, 31].map((cell) => ({ kind: 'player', seat: 0 as Seat, cell })), ...[37, 38, 39, 40].map((cell) => ({ kind: 'player', seat: 1 as Seat, cell }))].map(({ kind, seat, cell }) => ({ kind, seat, cell })),
    outline: [[-6.4, 0.75, -4.1], [6.4, 0.75, -4.1], [6.4, 0, 1.6], [4.15, 0, 1.6], [4.15, 0, 4.1], [4.15, -0.5, 4.2], [-4.15, -0.5, 4.2], [-4.15, 0, 4.1], [-4.15, 0, 1.6], [-6.4, 0, 1.6]],
    under: () => 0,
    dispose() { for (const g of meshes as BufferGeometry[]) g.dispose(); baked.dispose(); floor.dispose(); things.dispose() },
  }
}
