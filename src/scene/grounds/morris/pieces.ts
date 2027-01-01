/** The players of nine men's morris: pawns in the main colour of a side, with their hands on the hips. */
import type { BufferGeometry } from 'three'
import type { Seat } from '../../../contract.ts'
import { geometry } from '../../geometry.ts'
import type { Body, Pieces } from '../../ground.ts'
import type { Colors } from '../../kit.ts'
import { PAWN, pawn } from '../ludo/pawn.ts'

export const pieces: Pieces = {
  kinds: ['player'], careless: 0, facing: true,
  body: (): Body => PAWN,
  model: (_kind, seat: Seat, kit: Colors, fine: number): BufferGeometry => geometry(pawn(seat, kit, fine > 0.7, true), true),
}
