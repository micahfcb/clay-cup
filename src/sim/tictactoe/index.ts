/**
 * Tic-tac-toe as a match of rounds: first to three round wins, at most nine rounds.
 * Cells: 0 to 8 = row * 3 + column, row 0 at the far side. 9 to 11 and 12 to 14: the points that seat 0 and seat 1 have won.
 * 15 and 16: beside the board, where a new piece of seat 0 or seat 1 comes from.
 * The move that ends a round also clears the board for the next one: `capture` without `by`. After the last round the pieces stay.
 */
import type { Cell, Explain, Game, Lesson, Level, Piece, Result, Seat, Step } from '../../contract.ts'
import { rng } from '../rng.ts'
import type { Hooks } from '../search.ts'

/** `board` holds piece ids, -1 is empty. An id is round * 10 + the number of pieces before it in the round. */
export type TicState = { board: number[]; turn: 0 | 1; /** Who began this round. */ starter: 0 | 1; /** Rounds that are finished. */ played: number; wins: [number, number] }
export type TicMove = { cell: Cell }

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const TO_WIN = 3, ROUNDS = 9, POINT = 9, TRAY = 15, POINT_ID = 900
const KIND = ['ball', 'boots']
const ORDER = [4, 0, 2, 6, 8, 1, 3, 5, 7]

const used = (board: number[]) => board.reduce((n, id) => n + (id < 0 ? 0 : 1), 0)
const owner = (s: TicState, id: number) => (id < 0 ? -1 : (s.starter + (id % 10)) % 2)
/** Who owns each cell: -1, 0 or 1. */
const marks = (s: TicState) => s.board.map((id) => owner(s, id))
const lineOf = (m: number[]) => LINES.filter((l) => m[l[0]] >= 0 && m[l[0]] === m[l[1]] && m[l[0]] === m[l[2]])
const ended = (s: TicState) => s.wins[0] === TO_WIN || s.wins[1] === TO_WIN || s.played === ROUNDS
const point = (seat: number, i: number): Piece => ({ id: POINT_ID + seat * 10 + i, kind: 'point', seat: seat as Seat, cell: POINT + seat * 3 + i })

function put(s: TicState, cell: Cell) {
  const id = s.played * 10 + used(s.board), board = s.board.slice()
  board[cell] = id
  const placed = { ...s, board }, line = [...new Set(lineOf(marks(placed)).flat())].sort((a, b) => a - b)
  return { id, placed, line, full: used(board) === 9 }
}
function apply(s: TicState, m: TicMove): TicState {
  const { placed, line, full } = put(s, m.cell), other = (1 - s.turn) as 0 | 1
  if (!line.length && !full) return { ...placed, turn: other }
  const wins: [number, number] = [s.wins[0], s.wins[1]]
  if (line.length) wins[s.turn]++
  const next = { ...placed, wins, played: s.played + 1 }
  if (ended(next)) return { ...next, turn: other }
  const starter = line.length ? other : ((1 - s.starter) as 0 | 1)
  return { board: Array<number>(9).fill(-1), turn: starter, starter, played: next.played, wins }
}
function result(s: TicState): Result | null {
  if (!ended(s)) return null
  const [a, b] = s.wins, line = [...new Set(lineOf(marks(s)).flat())].sort((x, y) => x - y)
  const cells = line.length ? { cells: line } : {}
  if (a === b) return { winners: [], why: 'sameWins', ...cells }
  return { winners: [a > b ? 0 : 1], why: Math.max(a, b) === TO_WIN ? 'threeWins' : 'moreWins', ...cells }
}
const moves = (s: TicState): TicMove[] => (ended(s) ? [] : ORDER.filter((c) => s.board[c] < 0).map((cell) => ({ cell })))
/** Free cells that complete a line of `seat`. */
function wins(m: number[], seat: number): Cell[] {
  return m.flatMap((o, c) => (o < 0 && LINES.some((l) => l.includes(c) && l.every((x) => x === c || m[x] === seat)) ? [c] : []))
}

function value(s: TicState, seat: Seat): number {
  let sum = (s.wins[0] - s.wins[1]) * 250
  const m = marks(s)
  for (const l of LINES) {
    const a = l.filter((c) => m[c] === 0).length, b = l.filter((c) => m[c] === 1).length
    if (!a || !b) sum += (a * a - b * b) * 4
  }
  return seat === 0 ? sum : -sum
}

/* ---------- The computer player: one round is small enough to know completely ---------- */

type Known = { /** 1 win, 0 draw, -1 loss for the side to move, with best play. */ best: number; /** How well the side to move does when the other side plays at random. */ hope: number }
const known = new Map<number, Known>()
const keyOf = (m: number[], who: number) => m.reduce((k, o) => k * 3 + o + 1, who)
function solve(m: number[], who: number): Known {
  const key = keyOf(m, who), old = known.get(key)
  if (old) return old
  let out: Known
  if (lineOf(m).length) out = { best: -1, hope: -1 }
  else if (!m.includes(-1)) out = { best: 0, hope: 0 }
  else {
    const all = after(m, who)
    const best = Math.max(...all.map((x) => x.best))
    out = { best, hope: Math.max(...all.filter((x) => x.best === best).map((x) => x.hope)) }
  }
  known.set(key, out)
  return out
}
/** Each move with its value for `who`: exact against a perfect side, and the chance against one that plays at random. */
function after(m: number[], who: number): (Known & { cell: Cell })[] {
  const out: (Known & { cell: Cell })[] = []
  for (const cell of ORDER) {
    if (m[cell] >= 0) continue
    const n = m.slice()
    n[cell] = who
    const replies = lineOf(n).length || !n.includes(-1) ? [] : after2(n, 1 - who)
    out.push({ cell, best: -solve(n, 1 - who).best, hope: replies.length ? replies.reduce((a, b) => a + b, 0) / replies.length : lineOf(n).length ? 1 : 0 })
  }
  return out
}
function after2(n: number[], other: number): number[] {
  return ORDER.filter((c) => n[c] < 0).map((c) => {
    const k = n.slice()
    k[c] = other
    return lineOf(k).length ? -1 : k.includes(-1) ? solve(k, 1 - other).hope : 0
  })
}

/** How often each level sees its own win, their win, and a move that keeps the round safe. */
const SEES = { 1: [0.5, 0, 0], 2: [0.9, 0.55, 0.1], 3: [1, 0.95, 0.55], 4: [1, 1, 1] }
function think(s: TicState, level: Level, seed: number): TicMove {
  const rnd = rng(seed), [win, block, plan] = SEES[level]
  const m = marks(s), pick = (cells: Cell[]): TicMove => ({ cell: cells[Math.floor(rnd() * cells.length)] })
  const a = rnd(), b = rnd(), c = rnd()
  const mine = wins(m, s.turn), theirs = wins(m, 1 - s.turn)
  if (mine.length && a < win) return pick(mine)
  if (theirs.length && b < block) return pick(theirs)
  const all = after(m, s.turn)
  if (c >= plan) return pick(all.map((x) => x.cell))
  const best = Math.max(...all.map((x) => x.best)), good = all.filter((x) => x.best === best)
  const hope = Math.max(...good.map((x) => x.hope))
  // Level 4 takes the move that leaves the most room for mistakes. Level 3 takes any sound move.
  return pick((level === 4 ? good.filter((x) => x.hope > hope - 0.02) : good).map((x) => x.cell))
}

/** Reads a small picture, far row first: o is seat 0, x is seat 1, both as often, so that seat 0 is to move. */
export function picture(...rows: string[]): TicState {
  const next = [0, 1]
  const board = [...rows.join('').padEnd(9, '.')].map((ch) => {
    const seat = 'ox'.indexOf(ch)
    if (seat < 0) return -1
    next[seat] += 2
    return next[seat] - 2
  })
  if (next[1] !== next[0] + 1) throw new Error('uneven picture')
  return { board, turn: 0, starter: 0, played: 0, wins: [0, 0] }
}

const won = (s: TicState, m: TicMove) => put(s, m.cell).line.length > 0
const safe = (s: TicState, m: TicMove) => !wins(marks(put(s, m.cell).placed), 1).length
const twoWays = (s: TicState, m: TicMove) => wins(marks(put(s, m.cell).placed), 0).length > 1
/** The other side blocks one line, and the other line wins. */
const both = (s: TicState): TicMove[] => wins(marks(s), 0).slice(0, 2).map((cell) => ({ cell }))
const lessons: Lesson<TicState, TicMove>[] = [
  { id: 'line', title: 'lineTitle', say: 'lineSay', tasks: [
    { start: picture('x..', 'oo.', '.x.'), show: { cell: 5 }, good: won },
    { start: picture('ox.', '.ox', '...'), good: won },
  ] },
  { id: 'block', title: 'blockTitle', say: 'blockSay', tasks: [
    { start: picture('xx.', '.o.', '..o'), show: { cell: 2 }, good: safe },
    { start: picture('o.x', '..x', '.o.'), good: safe },
  ] },
  { id: 'two', title: 'twoTitle', say: 'twoSay', tasks: [
    { start: picture('ox.', '.o.', '..x'), show: { cell: 3 }, good: twoWays, then: both },
    { start: picture('..x', '.o.', 'xo.'), good: twoWays, then: both },
  ] },
  { id: 'match', title: 'matchTitle', say: 'matchSay', tasks: [], match: picture() },
]

export const tictactoe: Game<TicState, TicMove> & Hooks<TicState, TicMove> = {
  id: 'tictactoe',
  seats: [2, 2],
  start: () => picture(),
  turn: (s) => s.turn,
  moves,
  apply,
  result,
  pieces: (s) => [
    ...s.board.flatMap((id, cell) => (id < 0 ? [] : [{ id, kind: KIND[owner(s, id)], seat: owner(s, id) as Seat, cell }])),
    ...[0, 1].flatMap((seat) => Array.from({ length: s.wins[seat] }, (_, i) => point(seat, i))),
  ],
  path: (_, m) => [m.cell],
  steps(s, m) {
    const { id, placed, line, full } = put(s, m.cell)
    const out: Step[] = [
      { beat: 0, do: 'add', piece: { id, kind: KIND[s.turn], seat: s.turn, cell: TRAY + s.turn } },
      { beat: 1, do: 'move', id, to: m.cell, how: 'drop' },
    ]
    if (line.length) out.push({ beat: 2, do: 'line', cells: line }, { beat: 3, do: 'add', piece: point(s.turn, s.wins[s.turn]) })
    if ((line.length || full) && !ended(apply(s, m))) for (const old of placed.board) if (old >= 0) out.push({ beat: 4, do: 'capture', id: old })
    return out
  },
  same: (a, b) => a.cell === b.cell,
  value,
  explain(s, cell): Explain {
    const over = ended(s), m = marks(s)
    const mine = over ? [] : wins(m, s.turn), theirs = over ? [] : wins(m, 1 - s.turn)
    const now = [...(mine.length ? [{ rule: 'canWin', cells: mine }] : []), ...(theirs.length ? [{ rule: 'mustBlock', cells: theirs }] : [])]
    if (cell !== null && cell >= POINT && cell < TRAY) return { name: 'point', rule: 'pointRule', moves: [] }
    if (cell !== null && cell < 9 && m[cell] >= 0) return { name: KIND[m[cell]], rule: 'pieceRule', moves: [], now }
    return { name: 'board', rule: 'goal', moves: moves(s).map((x) => ({ path: [TRAY + s.turn, x.cell] })), now }
  },
  lessons,
  think,
  // Clearing the board is not a capture.
  worth: () => 0,
  /** Places where the other side could then win the round. */
  danger(s, m) {
    const { placed, line, full } = put(s, m.cell)
    return line.length || full ? [] : wins(marks(placed), 1 - s.turn)
  },
  why(s, m) {
    const marked = marks(s)
    if (wins(marked, s.turn).includes(m.cell)) return 'wins'
    if (wins(marked, 1 - s.turn).includes(m.cell)) return 'blocks'
    const next = marked.slice()
    next[m.cell] = s.turn
    return wins(next, s.turn).length > 1 ? 'twoWays' : 'good'
  },
}
