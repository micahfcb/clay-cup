/** The cup, the looks of the ball and the party for a won cup. Loaded only when somebody sees them. */
import type { Ball, Level } from '../contract.ts'
import type { Pieces, Shared } from './ground.ts'
import type { Party } from './party.ts'

export type { Party }
export const cupPieces = async (level: Level): Promise<Pieces> => (await import('./pieces/cup.ts')).cupPieces(level)
export const ballPieces = async (look: Ball): Promise<Pieces> => (await import('./pieces/balls.ts')).ballPieces(look)
export const createParty = async (shared: Shared, club: string, level: Level, fine: number): Promise<Party> => (await import('./party.ts')).createParty(shared, club, level, fine)
