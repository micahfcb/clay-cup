/**
 * The chess pieces: clay players, or the classic set. Models come from art/chess, the base and the paint are made here.
 * The models load together with this module, because the stage asks for them without waiting.
 */
import type { BufferGeometry } from 'three'
import type { Seat } from '../../../contract.ts'
import { asset } from '../../assets.ts'
import { geometry, loadMeshes } from '../../geometry.ts'
import type { Body, Pieces } from '../../ground.ts'
import type { Colors } from '../../kit.ts'
import { base, BASE } from './base.ts'
import { paint } from './paint.ts'

export const KINDS = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn']
export type PieceSet = 'players' | 'classic'
const TALL: Record<PieceSet, Record<string, number>> = {
  players: { king: 1.59, queen: 1.33, rook: 1.08, bishop: 1.4, knight: 1.23, pawn: 0.89 },
  classic: { king: 1.67, queen: 1.31, rook: 0.97, bishop: 1.3, knight: 1.15, pawn: 0.85 },
}

/** How loud a figure lands. */
const WEIGHT: Record<string, number> = { king: 1.5, queen: 1.3, rook: 1.5, bishop: 1, knight: 1.3, pawn: 0.7 }

/** The files look toward -z. The stage wants +z and turns seat 0 itself. */
function pieces(set: PieceSet, files: BufferGeometry[]): Pieces {
  return {
    kinds: KINDS, careless: 0, facing: true,
    body: (kind): Body => ({ radius: BASE.shade, height: TALL[set][kind], weight: WEIGHT[kind] }),
    model(kind: string, seat: Seat, kit: Colors, fine: number) {
      const light = fine < 0.9, m = base(seat, kit, !light)
      paint(m, files[KINDS.indexOf(kind) * 2 + (light ? 1 : 0)], kind, seat, kit)
      for (let i = 0; i < m.pos.length; i += 3) { m.pos[i] *= -1; m.pos[i + 2] *= -1; m.nor[i] *= -1; m.nor[i + 2] *= -1 }
      return geometry(m, true)
    },
  }
}
/** A weak connection gets a second and a third try. */
async function load(set: PieceSet, tries = 3): Promise<Pieces> {
  for (let i = 1; ; i++) {
    try { return pieces(set, await loadMeshes(asset(`models/chess/${set}.bin`))) }
    catch (e) { if (i >= tries) throw e; await new Promise((ok) => setTimeout(ok, 400 * i)) }
  }
}
export const players = await load('players')
/** Loads only when the switch is used. */
export const classic = () => load('classic')
