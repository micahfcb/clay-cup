/** Chess in a small stadium: a mowed pitch, two goals, two benches for captured pieces, and low stands. All of it is calmer than the pieces. */
import { Group, Mesh } from 'three'
import type { Seat } from '../../../contract.ts'
import { asset, loadTexture } from '../../assets.ts'
import { loadMeshes } from '../../geometry.ts'
import type { Ground, Shared } from '../../ground.ts'
import { clay } from '../../shade.ts'
import { STADIUM } from './layout.ts'
import { light } from './light.ts'
import { players } from './pieces.ts'

export { classic, players as pieces } from './pieces.ts'
const ROW = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook']

export async function open(shared: Shared): Promise<Ground> {
  const [meshes, baked, grass] = await Promise.all([loadMeshes(asset('models/chess/stadium.bin')), loadTexture('textures/chess/stadium.webp', { sharp: 4, down: true }), loadTexture('textures/chess/grass.webp', { repeat: true, sharp: 4 })])
  const root = new Group(), floor = clay({ kind: 'floor', relief: grass, rough: [0.4, 0.35] }), things = clay({ kind: 'scenery', relief: shared.clay, rough: [0.5, 0.3] })
  root.add(new Mesh(meshes[0], floor), new Mesh(meshes[1], things))
  for (const m of root.children) { m.matrixAutoUpdate = false; m.frustumCulled = false }
  const b = STADIUM.bench, top = STADIUM.floor + b.tall, onBench = (x: number, z: number) => Math.abs(x - b.x) < b.deep / 2 && b.z.some((mid) => Math.abs(z - mid) < b.long / 2)
  return {
    id: 'chess', root, light, baked, field: STADIUM.field, floors: [floor], pieces: players, size: 0.5, full: 16,
    lift: 0.14,
    frame: { half: [STADIUM.half, STADIUM.half], top: 0.42, pitch: 63, fill: 0.92, angle: 11, shift: -0.02 },
    cells: Array.from({ length: 64 }, (_, i) => i),
    show: [0, 1].flatMap((seat) => [...ROW.map((kind, x) => ({ kind, seat: seat as Seat, cell: seat ? x : 56 + x })), ...ROW.map((_, x) => ({ kind: 'pawn', seat: seat as Seat, cell: seat ? 8 + x : 48 + x }))]),
    at: (cell, out) => out.set((cell % 8) - 3.5, 0, (cell >> 3) - 3.5),
    // Three planks, five balls on each, the far end first. Captured pieces sit on the bench of the other team.
    rest: (seat, n, out) => out.set(b.x + ((n % 3) - 1) * (b.deep / 3), top, b.z[seat === 0 ? 0 : 1] - b.long / 2 + 0.23 + Math.floor(n / 3) * 0.4),
    under: (x, z) => (onBench(x, z) ? top : Math.max(Math.abs(x), Math.abs(z)) < STADIUM.half ? 0 : STADIUM.floor),
    dispose() { for (const g of meshes) g.dispose(); baked.dispose(); grass.dispose(); floor.dispose(); things.dispose() },
  }
}
