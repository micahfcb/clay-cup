/** Which model stands for a game, a side or a lesson in the menus. */
import type { GameId, Seat, Side, Subject } from '../contract.ts'

const PIECE: Record<GameId, string> = { checkers: 'man', chess: 'king', mancala: 'stone', dominoes: 'back', four: 'ball', ludo: 'runner', reversi: 'shirt', morris: 'player', tictactoe: 'ball' }
/** The piece of a side, for setup, plates, the curtain and the end. */
export const face = (game: GameId, side: Side, seat: Seat = 0, win = false): Subject => ({
  game, side, seat, kind: win && game === 'checkers' ? 'king' : game === 'tictactoe' && seat === 1 ? 'boots' : PIECE[game],
})
const LESSONS: Partial<Record<GameId, Record<string, string>>> = {
  checkers: { crownTitle: 'king' },
  chess: { pawnTitle: 'pawn', rookTitle: 'rook', bishopTitle: 'bishop', queenTitle: 'queen', kingTitle: 'king', knightTitle: 'knight', pawnMatchTitle: 'pawn', castleTitle: 'rook', promoteTitle: 'queen', enPassantTitle: 'pawn' },
}
export const lessonFace = (game: GameId, title: string, side: Side): Subject => { const f = face(game, side), kind = LESSONS[game]?.[title]; return kind && 'kind' in f ? { ...f, kind } : f }
/** Games with more than two seats show a bench for each team. */
export const SEATS: Partial<Record<GameId, number>> = { ludo: 4, dominoes: 4 }
/** Games whose field reaches close to the edge get small plates. */
export const SMALL_PLATES: GameId[] = ['ludo', 'dominoes']
