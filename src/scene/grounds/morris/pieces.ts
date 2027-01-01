/** The players of nine men's morris: hands on the hips, a foot on the ball. Seat 0 stands on a round base, seat 1 on one with eight sides. */
import type { BufferGeometry } from 'three'
import type { Seat } from '../../../contract.ts'
import { asset } from '../../assets.ts'
import { geometry, loadMeshes } from '../../geometry.ts'
import type { Body, Pieces } from '../../ground.ts'
import type { Colors } from '../../kit.ts'
import { Mesh } from '../../mesh.ts'
import { paint } from '../chess/paint.ts'
import { base, calm, FOOT_RADIUS } from '../ludo/base.ts'

const files = await loadMeshes(asset('models/morris-players.bin'))
export const pieces: Pieces = {
  kinds: ['player'], careless: 0, facing: true,
  body: (): Body => ({ radius: FOOT_RADIUS, height: 1 }),
  model(_kind, seat: Seat, kit: Colors, fine: number): BufferGeometry {
    const light = fine < 0.8, who = (seat % 2) as Seat, m = base(who, kit, !light)
    paint(m, files[who * 2 + (light ? 1 : 0)], 'rook', who, kit)
    // The file looks toward -z, and a model looks toward the camera.
    return geometry(new Mesh().place(calm(m), [0, 0, 0], Math.PI), true)
  },
}
