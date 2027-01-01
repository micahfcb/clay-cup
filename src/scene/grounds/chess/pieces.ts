/** The chess pieces: clay players, or the classic set. Models come from art/chess, the base and the paint are made here. */
import type { BufferGeometry } from 'three'
import type { Seat } from '../../../contract.ts'
import { asset } from '../../assets.ts'
import { geometry, loadMeshes } from '../../geometry.ts'
import type { Body, Pieces } from '../../ground.ts'
import type { Colors } from '../../kit.ts'
import { Mesh } from '../../mesh.ts'
import { base, BASE } from './base.ts'
import { paint } from './paint.ts'

export const KINDS = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn']
const TALL: Record<string, number> = { king: 1.48, queen: 1.25, rook: 1.03, bishop: 1.24, knight: 1.12, pawn: 0.83 }
export type PieceSet = 'players' | 'classic'

/** Forward is -z in the files, which is right for seat 0. Seat 1 is turned by half a turn here. */
export async function openPieces(set: PieceSet = 'players'): Promise<Pieces & { dispose(): void }> {
  const files = await loadMeshes(asset(`models/chess/${set}.bin`))
  const model = (kind: string, seat: Seat, kit: Colors, fine: number): BufferGeometry => {
    const light = fine < 0.8, file = files[KINDS.indexOf(kind) * 2 + (light ? 1 : 0)], m = base(seat, kit, !light)
    paint(m, file, kind, seat, kit)
    return geometry(m, true)
  }
  return { kinds: KINDS, careless: 0, facing: true, body: (kind): Body => ({ radius: BASE.radius, height: TALL[kind] }), model, dispose() { for (const g of files) g.dispose() } }
}
