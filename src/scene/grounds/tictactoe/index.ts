/** Tic-tac-toe in a schoolyard: a grid of rolled chalk, a wall with a blackboard for the rounds, sun through the leaves. */
import { Group, Mesh } from 'three'
import type { Cell } from '../../../contract.ts'
import { asset, loadTexture } from '../../assets.ts'
import { geometry, loadMeshes } from '../../geometry.ts'
import type { Ground, Pieces, Shared } from '../../ground.ts'
import { clay, type Light } from '../../shade.ts'
import { football } from '../four/ball.ts'
import { crossed, rosette } from './boots.ts'
import { YARD } from './layout.ts'

export const light: Light = {
  key: YARD.key, keyColor: [2, 1.87, 1.6], sky: [0.5, 0.56, 0.72], bounce: [0.46, 0.4, 0.32], front: [0.2, 0.2, 0.22], rim: [0.4, 0.42, 0.45], haze: [0.6, 0.66, 0.76],
  shadeTint: [0.94, 0.98, 1.1], lightTint: [1.03, 1, 0.95], grade: [1.12, 1.06, 0.22, 0.72],
}
export const pieces: Pieces = {
  kinds: ['ball', 'boots', 'point'], careless: 0,
  // A ball and the boots touch the yard in the middle only. A shade of their full size would show as a dark disc in front of them.
  body: (kind) => (kind === 'ball' ? { radius: YARD.ball, height: YARD.ball * 2, shade: 0.27 } : kind === 'boots' ? { radius: 0.44, height: 0.5, shade: 0.2 } : { radius: 0.2, height: 0.56 }),
  model: (kind, seat, kit, fine) => geometry(kind === 'ball' ? football(YARD.ball, seat, kit, fine, { tilt: 1.66 }) : kind === 'boots' ? crossed(seat, kit, fine) : rosette(seat, kit, fine), true),
}
export async function open(shared: Shared): Promise<Ground> {
  const [meshes, baked] = await Promise.all([loadMeshes(asset('models/tictactoe.bin')), loadTexture('textures/tictactoe.webp', { sharp: 4, down: true })])
  const root = new Group(), floor = clay({ kind: 'floor', relief: shared.asphalt, rough: [0.6, 0.35] }), things = clay({ kind: 'scenery', relief: shared.clay, rough: [0.9, 0.5] })
  root.add(new Mesh(meshes[0], floor), new Mesh(meshes[1], things))
  for (const m of root.children) { m.matrixAutoUpdate = false; m.frustumCulled = false }
  let flipped = false
  const at: Ground['at'] = (cell, out) => cell < 9 ? out.set((cell % 3) - 1, 0, Math.floor(cell / 3) - 1)
    : cell < 15 ? out.set(cell < 12 ? YARD.places[cell - 9] : -YARD.places[14 - cell], YARD.score - 0.3, YARD.board) : out.set(cell === 15 ? -YARD.tray[0] : YARD.tray[0], 0, YARD.tray[1])
  return {
    id: 'tictactoe', root, light, baked, field: YARD.field, /* No pressed marks: an empty place looks empty. */ floors: [], glow: 0.45, pieces, size: 0.5,
    frame: { half: [1.75, 1.66], top: 2.02, pitch: 50, fill: 0.95, angle: 11, shift: -0.01 }, focus: [0, 0, 4.2, 9],
    // The cut of the menu picture: from the front of the grid up to the top of the blackboard, without the things at the sides.
    outline: [[-1.64, 0.03, 1.66], [1.64, 0.03, 1.66], [1.64, 0.55, -2.02], [2, 0.55, -2.02], [2, 1.62, -2.02], [-2, 1.62, -2.02], [-2, 0.55, -2.02], [-1.64, 0.55, -2.02]],
    cells: Array.from({ length: 15 }, (_, i) => i as Cell), full: 0,
    show: [[0, 1], [2, 0], [4, 0], [5, 1], [6, 0], [8, 1]].map(([cell, seat]) => ({ kind: seat ? 'boots' : 'ball', seat: seat as 0 | 1, cell })),
    at,
    dress(_kits, flip) { flipped = flip },
    // The blackboard and the places beside the grid stay where they are. Pieces always look at the camera.
    pose(piece, _all, out) {
      at(piece.cell, out.pos); out.still = true
      if (piece.cell < 9) { if (flipped) { out.pos.x *= -1; out.pos.z *= -1 } out.yaw = Math.sin(piece.id * 7.7) * 0.09 }
    },
    // The rosettes hang on the wall, so they are touched there and not on the floor.
    touch(p, cells) {
      let best: number | null = null, d = 0.72
      for (const c of cells) { if (c >= 9) continue; const x = (c % 3) - 1, z = Math.floor(c / 3) - 1, e = Math.max(Math.abs(p.x - x), Math.abs(p.z - z)); if (e < d) { d = e; best = c } }
      const back = (YARD.score * Math.cos((50 * Math.PI) / 180)) / Math.sin((50 * Math.PI) / 180), z = flipped ? -p.z : p.z, side = flipped ? -p.x : p.x
      if (best === null && z < -2.2) for (const c of cells) if (c >= 9 && c < 15 && Math.abs((c < 12 ? YARD.places[c - 9] : -YARD.places[14 - c]) - side) < 0.27 && Math.abs(YARD.board - back - z) < 0.6) best = c
      return best
    },
    rest: (seat, _n, out) => out.set(seat === 0 ? -YARD.tray[0] : YARD.tray[0], 0, YARD.tray[1]),
    under: () => 0,
    dispose() { for (const g of meshes) g.dispose(); baked.dispose(); floor.dispose(); things.dispose() },
  }
}
