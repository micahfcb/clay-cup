/** Which model stands for a game, a side or a lesson in the menus. */
import type { Game, GameId, Lesson, Seat, Side, Subject } from '../contract.ts'

const PIECE: Record<GameId, string> = { checkers: 'man', chess: 'king', mancala: 'stone', dominoes: 'back', four: 'ball', ludo: 'runner', reversi: 'shirt', morris: 'player', tictactoe: 'ball' }
/** The piece of a side, for setup, plates, the curtain and the end. */
export const face = (game: GameId, side: Side, seat: Seat = 0, win = false): Subject => ({
  game, side, seat, kind: win && game === 'checkers' ? 'king' : game === 'tictactoe' && seat === 1 ? 'boots' : PIECE[game],
})
/** What a lesson shows first: its own position with the arrow of the move, and the last one the whole board. */
export function lessonFace(game: Game, lesson: Lesson<unknown, unknown>, sides: Side[]): Subject {
  const task = lesson.tasks[0], board = { board: game.id, sides }
  if (lesson.match || !task) return board
  const move = task.show ?? (task.good ? game.moves(task.start).find((m) => task.good!(task.start, m)) : undefined)
  return { ...board, pieces: game.pieces(task.start, 0), ...(move === undefined ? {} : { arrow: game.path(task.start, move) }) }
}
/** Games with more than two seats show a bench for each team. */
export const SEATS: Partial<Record<GameId, number>> = { ludo: 4, dominoes: 4 }
/** Games whose field reaches close to the edge get small plates. */
export const SMALL_PLATES: GameId[] = ['ludo', 'dominoes']
