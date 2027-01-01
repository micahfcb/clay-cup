import type { Game } from '../../contract.ts'
import { lessons } from './lessons.ts'
import { think } from './players.ts'
import { apply, explain, type Move, moves, path, pieces, result, same, start, type State, steps, value } from './rules.ts'

/** For the warning of level 1. Much faster than `danger` of the shared search, which needs up to seconds in chess. */
export { danger } from './rules.ts'
export type { Move, State } from './rules.ts'

/** Cells 0 to 63: row * 8 + column. Row 0 is the far side, where black (seat 1) starts. */
export const chess: Game<State, Move> = {
  id: 'chess', seats: [2, 2],
  start: () => start(),
  turn: s => s.turn,
  moves, apply, result, pieces, path, steps, same, value, explain, lessons, think,
}
