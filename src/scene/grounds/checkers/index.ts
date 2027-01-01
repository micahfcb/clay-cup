/** Checkers on the street court: calm clay asphalt in two middle tones, a wire fence, a low wall, and a bench for captured discs. */
import { Group, Mesh } from 'three'
import { asset, loadTexture } from '../../assets.ts'
import { geometry, loadMeshes } from '../../geometry.ts'
import type { Ground, Pieces, Shared } from '../../ground.ts'
import { bright } from '../../kit.ts'
import { dim, mixed } from '../../mesh.ts'
import { disc, DISC } from '../../pieces/disc.ts'
import { clay, type Light } from '../../shade.ts'
import { COURT } from './layout.ts'

export const light: Light = {
  key: COURT.key, keyColor: [2.42, 2.08, 1.6], sky: [0.44, 0.5, 0.66], bounce: [0.34, 0.3, 0.27], front: [0.2, 0.2, 0.22], rim: [0.34, 0.32, 0.34], haze: [0.2, 0.21, 0.27],
  shadeTint: [0.92, 0.97, 1.12], lightTint: [1.05, 1, 0.93], grade: [1.06, 1.24, 0.3, 0.68],
}
export const pieces: Pieces = {
  kinds: ['man', 'king'], careless: 0.16,
  // A tone of the main colour itself, so that the top stays one field.
  emblem: (kit) => (bright(kit.a) > 0.3 ? mixed(dim(kit.a, 0.5), kit.mark, 0.25) : mixed(dim(kit.a, 1.6), [0.5, 0.5, 0.5], 0.015)),
  body: (kind) => ({ radius: DISC.radius, height: kind === 'king' ? DISC.king : DISC.height }),
  model: (kind, seat, kit, fine) => geometry(disc(seat, kit, kind === 'king', fine), true),
}
export async function open(shared: Shared): Promise<Ground> {
  const [meshes, baked] = await Promise.all([loadMeshes(asset('models/court.bin')), loadTexture('textures/court.webp', { sharp: 4, down: true })])
  const root = new Group(), floor = clay({ kind: 'floor', relief: shared.asphalt, rough: [0.55, 0.3] }), things = clay({ kind: 'scenery', relief: shared.clay, rough: [0.9, 0.5] })
  root.add(new Mesh(meshes[0], floor), new Mesh(meshes[1], things))
  for (const m of root.children) { m.matrixAutoUpdate = false; m.frustumCulled = false }
  const b = COURT.bench
  return {
    id: 'checkers', root, light, baked, field: COURT.field, floors: [floor], pieces, size: 0.5,
    frame: { half: [COURT.half, COURT.half], top: 0.05, pitch: 57, fill: 0.9, angle: 11, shift: -0.03 },
    cells: Array.from({ length: 64 }, (_, i) => i), full: 12,
    show: Array.from({ length: 64 }, (_, cell) => cell).filter((c) => ((c >> 3) + c) % 2 === 1 && (c < 24 || c >= 40)).map((cell) => ({ kind: 'man', seat: cell < 24 ? 1 : 0, cell })),
    at: (cell, out) => out.set((cell % 8) - 3.5, 0, (cell >> 3) - 3.5),
    // Five rows of two, then the last two on top. The near end of the bench stays empty, because a button lies over it on tablets.
    rest: (seat, n, out) => { const top = n >= 10, row = top ? n - 9.5 : n >> 1; return out.set(b.x + (top ? 0 : ((n % 2) - 0.5) * 0.36), COURT.floor + b.tall + (top ? 0.24 : 0), seat === 0 ? -1.55 + row * 0.34 : 1.55 - row * 0.34) },
    under: (x, z) => (Math.abs(x - b.x) < b.deep / 2 && Math.abs(z - b.z) < b.long / 2 ? COURT.floor + b.tall : Math.max(Math.abs(x), Math.abs(z)) < COURT.half ? 0 : COURT.floor),
    dispose() { for (const g of meshes) g.dispose(); baked.dispose(); floor.dispose(); things.dispose() },
  }
}
