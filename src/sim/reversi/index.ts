/**
 * Reversi, 8 by 8. Seat 0 moves first. Cells: row * 8 + column, row 0 at the far side.
 * 64 and 65: beside the board, where a new shirt of seat 0 or seat 1 comes from.
 * A shirt never leaves its cell, so its id is its cell. A forced pass is the move { cell: -1 } with an empty path.
 */
import type { Cell, Explain, Game, Lesson, Result, Seat, Step } from '../../contract.ts'
import type { Hooks } from '../search.ts'

/** -1 empty, 0 or 1 the seat whose kit is up. */
export type ReversiState = { board: number[]; turn: 0 | 1 }
export type ReversiMove = { cell: Cell }

const TRAY = 64, PASS = -1
/** From each cell outwards in eight directions. */
const RAYS: Cell[][][] = Array.from({ length: 64 }, (_, cell) => {
  const out: Cell[][] = []
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue
    const ray: Cell[] = []
    for (let r = (cell >> 3) + dr, c = (cell & 7) + dc; r >= 0 && r < 8 && c >= 0 && c < 8; r += dr, c += dc) ray.push(r * 8 + c)
    if (ray.length) out.push(ray)
  }
  return out
})
const NEAR = RAYS.map((rays) => rays.map((ray) => ray[0]))
const CORNERS = [0, 7, 56, 63]
/** Corners first, then the edges, the dangerous places beside a corner last. */
const WEIGHT = [
  99, -25, 10, 6, 6, 10, -25, 99, -25, -45, 1, 1, 1, 1, -45, -25, 10, 1, 3, 2, 2, 3, 1, 10, 6, 1, 2, 1, 1, 2, 1, 6,
  6, 1, 2, 1, 1, 2, 1, 6, 10, 1, 3, 2, 2, 3, 1, 10, -25, -45, 1, 1, 1, 1, -45, -25, 99, -25, 10, 6, 6, 10, -25, 99,
]
const ORDER = Array.from({ length: 64 }, (_, c) => c).sort((a, b) => WEIGHT[b] - WEIGHT[a] || a - b)
/** The corner that each place beside a corner belongs to. */
const BESIDE = new Map(CORNERS.flatMap((corner) => NEAR[corner].map((c) => [c, corner] as [Cell, Cell])))

function turns(board: number[], cell: Cell, who: number): Cell[] {
  const out: Cell[] = []
  if (board[cell] >= 0) return out
  for (const ray of RAYS[cell]) {
    let n = 0
    while (n < ray.length && board[ray[n]] === 1 - who) n++
    if (n && n < ray.length && board[ray[n]] === who) for (let i = 0; i < n; i++) out.push(ray[i])
  }
  return out
}
function legal(board: number[], cell: Cell, who: number): boolean {
  if (board[cell] >= 0) return false
  for (const ray of RAYS[cell]) {
    if (board[ray[0]] !== 1 - who) continue
    let n = 1
    while (n < ray.length && board[ray[n]] === 1 - who) n++
    if (n < ray.length && board[ray[n]] === who) return true
  }
  return false
}
const places = (board: number[], who: number): Cell[] => ORDER.filter((c) => legal(board, c, who))
const canMove = (board: number[], who: number): boolean => ORDER.some((c) => legal(board, c, who))

function moves(s: ReversiState): ReversiMove[] {
  const own = places(s.board, s.turn)
  if (own.length) return own.map((cell) => ({ cell }))
  return canMove(s.board, 1 - s.turn) ? [{ cell: PASS }] : []
}
function apply(s: ReversiState, m: ReversiMove): ReversiState {
  const turn = (1 - s.turn) as 0 | 1
  if (m.cell === PASS) return { board: s.board, turn }
  const board = s.board.slice()
  for (const c of turns(s.board, m.cell, s.turn)) board[c] = s.turn
  board[m.cell] = s.turn
  return { board, turn }
}
const count = (board: number[], who: number) => board.reduce((n, o) => n + (o === who ? 1 : 0), 0)
function result(s: ReversiState): Result | null {
  if (canMove(s.board, s.turn) || canMove(s.board, 1 - s.turn)) return null
  const a = count(s.board, 0), b = count(s.board, 1)
  return a === b ? { winners: [], why: 'sameShirts' } : { winners: [a > b ? 0 : 1], why: 'moreShirts' }
}

/** Early on, corners, many own moves and few open shirts count. Near the end, the number of shirts takes over. */
function value(s: ReversiState, seat: Seat): number {
  const { board } = s
  let empty = 0, shirts = 0, place = 0, open = 0, free = 0
  for (let c = 0; c < 64; c++) {
    const o = board[c]
    if (o < 0) {
      empty++
      if (legal(board, c, 0)) free++
      if (legal(board, c, 1)) free--
      continue
    }
    const sign = o === 0 ? 1 : -1
    shirts += sign
    const corner = BESIDE.get(c)
    // Beside a taken corner a shirt is no danger any more.
    place += sign * (corner !== undefined && board[corner] >= 0 ? 6 : WEIGHT[c])
    for (const n of NEAR[c]) if (board[n] < 0) { open += sign; break }
  }
  const end = Math.max(0, 16 - empty) / 16
  const sum = Math.max(-950, Math.min(950, place * 1.5 + (1 - end) * (free * 8 - open * 5) + shirts * (end * 14)))
  return seat === 0 ? sum : -sum
}

/** Reads a picture, far row first: o is seat 0, x is seat 1. */
export function picture(rows: string[], turn: 0 | 1 = 0): ReversiState {
  return { board: [...rows.join('')].map((ch) => 'ox'.indexOf(ch)), turn }
}
const E = '........'
const many = (n: number) => (s: ReversiState, m: ReversiMove) => turns(s.board, m.cell, s.turn).length >= n
const lessons: Lesson<ReversiState, ReversiMove>[] = [
  { id: 'flip', title: 'flipTitle', say: 'flipSay', tasks: [
    { start: picture([E, E, E, '..ox....', E, E, E, E]), show: { cell: 28 } },
    { start: picture([E, E, '....x...', '...ox...', '...xo...', E, E, E]) },
  ] },
  { id: 'many', title: 'manyTitle', say: 'manySay', tasks: [
    { start: picture([E, E, '.oxxx...', '..x.....', '...x....', E, E, E]), show: { cell: 21 }, good: many(3) },
    { start: picture([E, '...o....', '...x....', '...x.xo.', '.ox.....', '....x...', '.....o..', E]), good: many(3) },
  ] },
  { id: 'corner', title: 'cornerTitle', say: 'cornerSay', tasks: [
    { start: picture(['.xxo....', '.x......', '..ox....', '...ox...', E, E, E, E]), show: { cell: 0 }, good: (_, m) => CORNERS.includes(m.cell) },
    { start: picture([E, E, '......o.', '...oxx.x', '...xox.x', '....x..x', '......xx', '...oxxx.']), good: (_, m) => CORNERS.includes(m.cell) },
  ] },
  { id: 'match', title: 'matchTitle', say: 'matchSay', tasks: [], match: picture([E, E, '..xxx...', '..oxo...', '..xoo...', '...o....', E, E]) },
]

export const reversi: Game<ReversiState, ReversiMove> & Hooks<ReversiState, ReversiMove> = {
  id: 'reversi',
  seats: [2, 2],
  start: () => picture([E, E, E, '...xo...', '...ox...', E, E, E]),
  turn: (s) => s.turn,
  moves,
  apply,
  result,
  pieces: (s) => s.board.flatMap((o, cell) => (o < 0 ? [] : [{ id: cell, kind: 'shirt', seat: o as Seat, cell }])),
  path: (_, m) => (m.cell === PASS ? [] : [m.cell]),
  steps(s, m) {
    if (m.cell === PASS) return [{ beat: 0, do: 'pass', seat: s.turn }]
    const far = (c: Cell) => Math.max(Math.abs((c >> 3) - (m.cell >> 3)), Math.abs((c & 7) - (m.cell & 7)))
    const out: Step[] = [
      { beat: 0, do: 'add', piece: { id: m.cell, kind: 'shirt', seat: s.turn, cell: TRAY + s.turn } },
      { beat: 1, do: 'move', id: m.cell, to: m.cell, how: 'drop' },
    ]
    // The turning runs outwards from the new shirt.
    for (const c of turns(s.board, m.cell, s.turn).sort((a, b) => far(a) - far(b))) out.push({ beat: 1 + far(c), do: 'become', id: c, kind: 'shirt', seat: s.turn })
    return out
  },
  same: (a, b) => a.cell === b.cell,
  value,
  explain(s, cell): Explain {
    const all = moves(s), stuck = all.length === 1 && all[0].cell === PASS
    const show = all.filter((m) => m.cell !== PASS).map((m) => ({ path: [m.cell], capture: turns(s.board, m.cell, s.turn) }))
    const corners = all.filter((m) => CORNERS.includes(m.cell)).map((m) => m.cell)
    const now = [...(stuck ? [{ rule: 'mustPass', cells: [] }] : []), ...(corners.length ? [{ rule: 'corner', cells: corners }] : [])]
    // For one shirt: the moves that would turn it.
    if (cell !== null && s.board[cell] >= 0) return { name: 'shirt', rule: 'shirtRule', moves: show.filter((x) => x.capture.includes(cell)), now }
    return { name: 'board', rule: 'goal', moves: show, now }
  },
  lessons,
  // Measured with scripts/balance.ts.
  tune: { random: 0.65, noise: 340, miss: 0.85, blur: 420, spread: 300 },
  key: (s) => s.turn + String.fromCharCode(...Array.from({ length: 8 }, (_, r) => s.board.slice(r * 8, r * 8 + 8).reduce((k, o) => k * 3 + o + 1, 0))),
  loud: (_, m) => CORNERS.includes(m.cell),
  /** Corners that the other side could take next. */
  danger(s, m) {
    const next = apply(s, m)
    return CORNERS.filter((c) => legal(next.board, c, next.turn))
  },
  why: (s, m) => (m.cell === PASS ? 'mustPass' : CORNERS.includes(m.cell) ? 'corner' : turns(s.board, m.cell, s.turn).length > 3 ? 'many' : 'good'),
}
