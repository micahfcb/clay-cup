/** Four in a row in a goal: balls in kit colours fall through seven lanes, under a floodlight at dusk. */
import { Color, DataTexture, Group, Mesh } from 'three'
import { asset, loadTexture } from '../../assets.ts'
import { geometry, loadMeshes } from '../../geometry.ts'
import type { Ground, Pieces, Shared } from '../../ground.ts'
import { clay, type Light } from '../../shade.ts'
import { football } from './ball.ts'
import { GOAL, middle } from './layout.ts'

/** White light from the mast on the left, a calm evening around it. The frame of the lanes is a pale middle tone between the two sides. */
export const light: Light = {
  key: GOAL.key, keyColor: [2.6, 2.4, 2.05], sky: [0.34, 0.37, 0.56], bounce: [0.26, 0.23, 0.25], front: [0.24, 0.23, 0.26], rim: [0.4, 0.38, 0.42], haze: [0.24, 0.25, 0.36],
  shadeTint: [0.96, 0.97, 1.08], lightTint: [1.03, 1, 0.95], grade: [1.1, 1.08, 0.36, 0.7],
}
/**
 * The goal stands upright, so the camera stands low. At 12 degrees a hole is 98% as high as it is wide, and the edge of the
 * panel hides 4% of it. From 55 degrees, as on the flat boards, a hole would be half as high and its lower part hidden.
 */
export const PITCH = 12
export const pieces: Pieces = {
  kinds: ['ball'], careless: 0, body: () => ({ radius: GOAL.ball, height: GOAL.ball * 2 }),
  model: (_kind, seat, kit, fine) => geometry(football(GOAL.ball, seat, kit, fine, { tilt: 0.82, nest: true }), true),
}
export async function open(shared: Shared): Promise<Ground> {
  const [meshes, map] = await Promise.all([loadMeshes(asset('models/four.bin')), loadTexture('textures/four.webp', { sharp: 4, down: true })])
  const root = new Group(), floor = clay({ kind: 'floor', relief: shared.clay, rough: [0.5, 0.5] }), things = clay({ kind: 'scenery', relief: shared.clay, rough: [0.9, 0.5] })
  // The baked light of the turf belongs to the turf alone. The balls stand in front of it, in full light.
  const full = new DataTexture(new Uint8Array([255, 255, 128, 255]), 1, 1), own = floor.uniforms.uField.value.clone(); full.needsUpdate = true; own.set(...GOAL.field)
  floor.uniforms.uLightMap = { value: map }; floor.uniforms.uField = { value: own }
  // The camera looks along the turf: a rim of light there would turn it white.
  floor.uniforms.uRim = { value: new Color(0.1, 0.12, 0.12) }
  root.add(new Mesh(meshes[0], floor), new Mesh(meshes[1], things))
  for (const m of root.children) { m.matrixAutoUpdate = false; m.frustumCulled = false }
  const w = 4.08, top = GOAL.bar + 0.3
  return {
    id: 'four', root, light, baked: full, field: [-50, -50, 100, 100], floors: [], pieces, size: 0.5,
    frame: { half: [4.25, 0.25], top: 7.72, pitch: PITCH, fill: 0.93, angle: 11, shift: -0.01 }, focus: [0, 0, 5.6, 13],
    standing: { z: GOAL.front, up: GOAL.ball }, outline: [[-w, 0.06, 0.3], [w, 0.06, 0.3], [w, top, 0.3], [-w, top, 0.3]],
    cells: Array.from({ length: 49 }, (_, i) => i), full: 0,
    show: [[35, 0], [36, 1], [37, 0], [38, 1], [39, 1], [40, 0], [30, 0], [31, 0], [32, 1], [24, 1], [25, 0], [18, 0]].map(([cell, seat]) => ({ kind: 'ball', seat: seat as 0 | 1, cell })),
    at: (cell, out) => { const [x, y] = middle(cell); return out.set(x, y - GOAL.ball, 0) },
    // A touch anywhere in a lane means its free hole.
    touch(p, cells) {
      if (Math.abs(p.x) > 3.9) return null
      let best: number | null = null, d = Infinity
      for (const c of cells) { const [x, y] = middle(c), side = Math.abs(x - p.x), e = side * 100 + Math.abs(y - p.y); if (side < 0.9 && e < d) { d = e; best = c } }
      return best
    },
    rest: (seat, n, out) => out.set(seat ? 5 : -5, 0, n * 0.4), under: () => 0,
    dispose() { for (const g of meshes) g.dispose(); map.dispose(); full.dispose(); floor.dispose(); things.dispose() },
  }
}
