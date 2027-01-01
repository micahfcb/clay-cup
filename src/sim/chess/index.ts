import type { Game } from '../../contract.ts'
import type { Hooks } from '../search.ts'
import { lessons } from './lessons.ts'
import { think } from './players.ts'
import { apply, danger, explain, type Move, moves, path, pieces, result, same, start, type State, steps, value } from './rules.ts'

export { danger } from './rules.ts'
export type { Move, State } from './rules.ts'

/** The reason for a hint, when a special rule is behind it. Keys as in `explain`. */
function why(s: State, m: Move): string | null {
  if (m.promote) return 'promote'
  const now = explain(s, m.from).now ?? [], rule = (...names: string[]) => now.find(n => names.includes(n.rule) && n.cells.includes(m.to))?.rule
  return rule('enPassant') ?? rule('checkCapture', 'checkMove', 'checkBlock') ?? rule('castle') ?? null
}

/** Cells 0 to 63: row * 8 + column. Row 0 is the far side, where black (seat 1) starts. */
export const chess: Game<State, Move> & Hooks<State, Move> = {
  id: 'chess', seats: [2, 2],
  start: () => start(),
  turn: s => s.turn,
  moves, apply, result, pieces, path, steps, same, value, explain, lessons, think, danger, why,
}
