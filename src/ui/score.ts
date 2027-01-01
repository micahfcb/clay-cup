/** What a plate counts for its side: pieces taken, rounds won, runners at home, and so on. */
import type { GameId, MatchView, Seat } from '../contract.ts'

/** `taken` counts pieces of the other side, `own` counts something that is good to have or, in dominoes, to lose. `of` is a goal with few steps. */
export type Score = { n: number; what: 'taken' | 'own'; of?: number }
const START: Partial<Record<GameId, number>> = { checkers: 12, chess: 16, morris: 9 }

export function score(v: Pick<MatchView, 'game' | 'pieces' | 'seats'> & { lesson?: unknown }, seat: Seat): Score | null {
  const inside = (from: number, to = from) => v.pieces.filter((p) => p.cell >= from && p.cell <= to).length, start = START[v.game]
  // The short match of a lesson starts with a few pieces only, so nobody took the others.
  if (start && v.lesson) return null
  if (start) return { what: 'taken', n: Math.max(0, start - v.pieces.filter((p) => p.seat === 1 - seat).length) }
  if (v.game === 'reversi') return { what: 'own', n: v.pieces.filter((p) => p.seat === seat && p.cell < 64).length }
  if (v.game === 'mancala') return { what: 'own', n: inside(seat ? 13 : 6) }
  if (v.game === 'dominoes') return { what: 'own', n: inside(200 + seat * 30, 229 + seat * 30) }
  if (v.game === 'tictactoe') return { what: 'own', n: inside(9 + seat * 3, 11 + seat * 3), of: 3 }
  // Two teams sit in the corners 0 and 2.
  if (v.game === 'ludo') return { what: 'own', n: inside(65 + 10 * (v.seats.length === 2 ? seat * 2 : seat)), of: 4 }
  return null
}
