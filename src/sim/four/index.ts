/**
 * Four in a row. 7 lanes, 6 rows, balls drop.
 * Cells: 0 to 41 = row * 7 + lane, row 0 at the top, lane 0 at the left. 42 to 48: the mouth above each lane, where a ball appears before it falls.
 * `path` is the one cell where the ball lands. The ground should treat a touch anywhere in a lane as that cell.
 */
import type { Cell, Explain, Game, Lesson, Result, Seat, Step } from '../../contract.ts'
import type { Hooks } from '../search.ts'

const W = 7, H = 6, SIZE = W * H
/** `board` holds ball ids from the top left, -1 is empty. Ball n was dropped as move n, so even ids belong to seat 0. */
export type FourState = { board: number[]; n: number }
export type FourMove = { col: number }

/** All 69 lines of four, and for each cell the lines through it. */
const LINES: number[][] = []
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++)
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]])
    if (r + 3 * dr < H && c + 3 * dc >= 0 && c + 3 * dc < W) LINES.push([0, 1, 2, 3].map((i) => (r + i * dr) * W + c + i * dc))
const THROUGH = Array.from({ length: SIZE }, (_, cell) => LINES.filter((l) => l.includes(cell)))
const ORDER = [3, 2, 4, 1, 5, 0, 6]

const owner = (id: number): number => (id < 0 ? -1 : id & 1)
const turn = (s: FourState): Seat => (s.n & 1) as Seat
function landing(s: FourState, col: number): Cell {
  for (let r = H - 1; r >= 0; r--) if (s.board[r * W + col] < 0) return r * W + col
  return -1
}
/** The cells of every full line through `cell`. Only the newest ball can have made one. */
function lineAt(s: FourState, cell: Cell): Cell[] | null {
  const who = owner(s.board[cell])
  const found = THROUGH[cell].filter((l) => l.every((c) => owner(s.board[c]) === who))
  return found.length ? [...new Set(found.flat())].sort((a, b) => a - b) : null
}
function apply(s: FourState, m: FourMove): FourState {
  const board = s.board.slice()
  board[landing(s, m.col)] = s.n
  return { board, n: s.n + 1 }
}
function result(s: FourState): Result | null {
  if (s.n < 7) return null
  const cells = lineAt(s, s.board.indexOf(s.n - 1))
  if (cells) return { winners: [((s.n - 1) & 1) as Seat], why: 'fourInLine', cells }
  return s.n === SIZE ? { winners: [], why: 'boardFull' } : null
}
/** Landing cells where `seat` would complete a line now, whoever is to move. */
export function wins(s: FourState, seat: number): Cell[] {
  const out: Cell[] = []
  for (let col = 0; col < W; col++) {
    const cell = landing(s, col)
    if (cell >= 0 && THROUGH[cell].some((l) => l.every((c) => c === cell || owner(s.board[c]) === seat))) out.push(cell)
  }
  return out
}

/** Open lines count by how full they are. An open three counts more where the turn order will reach it: odd rows for seat 0, even rows for seat 1. */
function value(s: FourState, seat: Seat): number {
  let sum = 0
  for (const l of LINES) {
    let a = 0, b = 0, hole = -1
    for (const c of l) { const o = owner(s.board[c]); if (o === 0) a++; else if (o === 1) b++; else hole = c }
    if (a && b) continue
    const n = a + b
    if (!n) continue
    let v = n === 1 ? 1 : n === 2 ? 7 : 36
    if (n === 3 && ((H - Math.floor(hole / W)) & 1) === (a ? 1 : 0)) v += 24
    sum += a ? v : -v
  }
  sum = Math.max(-950, Math.min(950, sum))
  return seat === 0 ? sum : -sum
}

/** Reads a small picture, top row first: o is seat 0, x is seat 1. Both must have the same number of balls, so that seat 0 is to move. */
export function picture(...rows: string[]): FourState {
  const board = Array<number>(SIZE).fill(-1)
  const next = [0, 1]
  for (let i = rows.length - 1; i >= 0; i--) for (let c = 0; c < W; c++) {
    const seat = 'ox'.indexOf(rows[i][c])
    if (seat < 0) continue
    board[(H - rows.length + i) * W + c] = next[seat]
    next[seat] += 2
  }
  if (next[1] !== next[0] + 1) throw new Error('uneven picture')
  return { board, n: next[0] }
}

const won = (s: FourState, m: FourMove) => result(apply(s, m))?.why === 'fourInLine'
const safe = (s: FourState, m: FourMove) => wins(apply(s, m), 1).length === 0
const lessons: Lesson<FourState, FourMove>[] = [
  { id: 'drop', title: 'dropTitle', say: 'dropSay', tasks: [
    { start: picture(), show: { col: 3 } },
    { start: picture('...o...', '...x...') },
  ] },
  { id: 'line', title: 'lineTitle', say: 'lineSay', tasks: [
    { start: picture('.xxx...', '.ooo...'), show: { col: 4 }, good: won },
    { start: picture('.o.....', '.o..x..', '.o..xx.'), good: won },
    { start: picture('....x..', '..oox..', '.oxxo..', 'ooxxox.'), good: won },
  ] },
  { id: 'block', title: 'blockTitle', say: 'blockSay', tasks: [
    { start: picture('.oo....', 'oxxx...'), show: { col: 4 }, good: safe },
    { start: picture('.....x.', '..o..x.', '.oo..x.'), good: safe },
  ] },
  { id: 'two', title: 'twoTitle', say: 'twoSay', tasks: [
    { start: picture('..xx...', '..oo...'), show: { col: 4 }, good: (s, m) => wins(apply(s, m), 0).length >= 2 && safe(s, m),
      // The other side blocks one line, and the other line wins.
      then: (s) => wins(s, 0).slice(0, 2).map((c) => ({ col: c % 7 })) },
  ] },
  { id: 'match', title: 'matchTitle', say: 'matchSay', tasks: [], match: picture('...o...', '..xox..') },
]

export const four: Game<FourState, FourMove> & Hooks<FourState, FourMove> = {
  id: 'four',
  seats: [2, 2],
  start: () => ({ board: Array<number>(SIZE).fill(-1), n: 0 }),
  turn,
  moves: (s) => ORDER.filter((col) => s.board[col] < 0).map((col) => ({ col })),
  apply,
  result,
  pieces: (s) => s.board.flatMap((id, cell) => (id < 0 ? [] : [{ id, kind: 'ball', seat: (id & 1) as Seat, cell }])),
  path: (s, m) => [landing(s, m.col)],
  steps(s, m) {
    const seat = turn(s), to = landing(s, m.col)
    const out: Step[] = [
      { beat: 0, do: 'add', piece: { id: s.n, kind: 'ball', seat, cell: SIZE + m.col } },
      { beat: 1, do: 'move', id: s.n, to, how: 'drop' },
    ]
    const cells = lineAt(apply(s, m), to)
    if (cells) out.push({ beat: 2, do: 'line', cells })
    return out
  },
  same: (a, b) => a.col === b.col,
  value,
  explain(s, cell): Explain {
    const over = result(s)
    const seat = turn(s), mine = over ? [] : wins(s, seat), theirs = over ? [] : wins(s, 1 - seat)
    const now = [
      ...(mine.length ? [{ rule: 'canWin', cells: mine }] : []),
      ...(theirs.length ? [{ rule: 'mustBlock', cells: theirs }] : []),
    ]
    const ball = cell !== null && cell < SIZE && s.board[cell] >= 0
    const moves = over ? [] : four.moves(s).map((m) => ({ path: [SIZE + m.col, landing(s, m.col)] }))
    return ball ? { name: 'ball', rule: 'ballRule', moves: [], now } : { name: 'board', rule: 'goal', moves, now }
  },
  lessons,
  // Measured with scripts/balance.ts.
  tune: { random: 0.59, noise: 320, miss: 0.4, blur: 110, spread: 120 },
  key: (s) => s.board.map((id) => owner(id) + 1).join(''),
  loud: () => false,
  why(s, m) {
    const to = landing(s, m.col), seat = turn(s)
    if (wins(s, seat).includes(to)) return 'wins'
    if (wins(s, 1 - seat).includes(to)) return 'blocks'
    return wins(apply(s, m), seat).length > 1 ? 'twoWays' : 'good'
  },
}
