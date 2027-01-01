/**
 * American checkers. Men step and jump forward, kings in all four directions. Capturing is forced, any capture may be
 * chosen, a chain must be finished, and a man that reaches the last row becomes a king and stops there.
 */
import type { Cell, Explain, Game, Lesson, Piece, Result, Seat, Step } from '../../contract.ts'
import { rng } from '../rng.ts'
import type { Hooks } from '../search.ts'

/** A piece is one number: id * 4 + 2 for a king + seat. 0 is an empty square. */
export type State = {
  board: number[]
  turn: 0 | 1
  /** Plies since the last capture or move of a man. */
  quiet: number
  /** Two halves of the position key, and the keys of the earlier positions since the last capture or move of a man. */
  h: [number, number]
  past: number[]
}
export type Move = { path: Cell[]; take: Cell[] }

const KING = 2
const DRAW_PLIES = 80
const seatOf = (p: number): 0 | 1 => (p & 1) as 0 | 1
const isKing = (p: number): boolean => (p & KING) !== 0
const idOf = (p: number): number => p >> 2
const rowOf = (c: Cell): number => c >> 3
const lastRow = (seat: number): number => (seat === 0 ? 0 : 7)

// Directions: 0 and 1 lead away from seat 0, 2 and 3 towards it.
const STEP: Int8Array = new Int8Array(64 * 4).fill(-1)
const JUMP: Int8Array = new Int8Array(64 * 4).fill(-1)
const DARK: Cell[] = []
for (let c = 0; c < 64; c++) {
  const row = c >> 3, col = c & 7
  if ((row + col) % 2 === 0) continue
  DARK.push(c)
  ;[[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([dr, dc], d) => {
    const inside = (n: number) => row + dr * n >= 0 && row + dr * n < 8 && col + dc * n >= 0 && col + dc * n < 8
    if (inside(1)) STEP[c * 4 + d] = (row + dr) * 8 + col + dc
    if (inside(2)) JUMP[c * 4 + d] = (row + dr * 2) * 8 + col + dc * 2
  })
}
const firstDir = (p: number): number => (isKing(p) || seatOf(p) === 0 ? 0 : 2)
const endDir = (p: number): number => (isKing(p) || seatOf(p) === 1 ? 4 : 2)

// Random numbers for the position key: [cell][man or king, seat], and one for the side to move.
const next = rng(20240607)
const word = (): number => (next() * 4294967296) | 0
const HI = Int32Array.from({ length: 256 }, word)
const LO = Int32Array.from({ length: 256 }, word)
const TURN_HI = word(), TURN_LO = word()
const keyOf = (h: [number, number]): number => (h[0] >>> 0) * 2097152 + (h[1] >>> 11)

function build(board: number[], turn: 0 | 1): State {
  let hi = turn ? TURN_HI : 0, lo = turn ? TURN_LO : 0
  for (const c of DARK) if (board[c]) { hi ^= HI[c * 4 + (board[c] & 3)]; lo ^= LO[c * 4 + (board[c] & 3)] }
  return { board, turn, quiet: 0, h: [hi, lo], past: [] }
}

/** A position from lists of cells, for lessons and tests. */
export function position(turn: 0 | 1, men: [Cell[], Cell[]], kings: [Cell[], Cell[]] = [[], []]): State {
  const board = new Array<number>(64).fill(0)
  let id = 1
  for (const seat of [0, 1] as const) {
    for (const c of men[seat]) board[c] = id++ * 4 + seat
    for (const c of kings[seat]) board[c] = id++ * 4 + KING + seat
  }
  return build(board, turn)
}

/** Adds every complete chain of jumps that starts with `path`. The jumping piece is off the board meanwhile. */
function chains(board: number[], p: number, path: Cell[], take: Cell[], out: Move[]): void {
  const at = path[path.length - 1]
  let more = false
  for (let d = firstDir(p), end = endDir(p); d < end; d++) {
    const to = JUMP[at * 4 + d]
    if (to < 0 || board[to]) continue
    const over = STEP[at * 4 + d], victim = board[over]
    if (!victim || seatOf(victim) === seatOf(p) || take.includes(over)) continue
    more = true
    const path2 = [...path, to], take2 = [...take, over]
    if (!isKing(p) && rowOf(to) === lastRow(seatOf(p))) out.push({ path: path2, take: take2 })
    else chains(board, p, path2, take2, out)
  }
  if (!more && take.length) out.push({ path, take })
}

function jumps(board: number[], seat: number): Move[] {
  const out: Move[] = []
  for (const c of DARK) {
    const p = board[c]
    if (!p || seatOf(p) !== seat) continue
    let can = false
    for (let d = firstDir(p), end = endDir(p); d < end && !can; d++) {
      const to = JUMP[c * 4 + d], victim = to < 0 ? 0 : board[STEP[c * 4 + d]]
      can = to >= 0 && !board[to] && victim !== 0 && seatOf(victim) !== seat
    }
    if (!can) continue
    board[c] = 0
    chains(board, p, [c], [], out)
    board[c] = p
  }
  return out
}

function movesOf(s: State, seat: 0 | 1): Move[] {
  const out = jumps(s.board, seat)
  if (out.length) return out
  for (const c of DARK) {
    const p = s.board[c]
    if (!p || seatOf(p) !== seat) continue
    for (let d = firstDir(p), end = endDir(p); d < end; d++) {
      const to = STEP[c * 4 + d]
      if (to >= 0 && !s.board[to]) out.push({ path: [c, to], take: [] })
    }
  }
  return out
}

function canMove(s: State): boolean {
  for (const c of DARK) {
    const p = s.board[c]
    if (!p || seatOf(p) !== s.turn) continue
    for (let d = firstDir(p), end = endDir(p); d < end; d++) {
      const to = STEP[c * 4 + d]
      if (to < 0) continue
      if (!s.board[to]) return true
      const far = JUMP[c * 4 + d]
      if (far >= 0 && !s.board[far] && seatOf(s.board[to]) !== s.turn) return true
    }
  }
  return false
}

function apply(s: State, m: Move): State {
  const board = s.board.slice()
  const from = m.path[0], to = m.path[m.path.length - 1]
  const p = board[from]
  const after = !isKing(p) && rowOf(to) === lastRow(s.turn) ? p | KING : p
  let hi = s.h[0] ^ TURN_HI ^ HI[from * 4 + (p & 3)] ^ HI[to * 4 + (after & 3)]
  let lo = s.h[1] ^ TURN_LO ^ LO[from * 4 + (p & 3)] ^ LO[to * 4 + (after & 3)]
  board[from] = 0
  for (const c of m.take) { hi ^= HI[c * 4 + (board[c] & 3)]; lo ^= LO[c * 4 + (board[c] & 3)]; board[c] = 0 }
  board[to] = after
  const reset = m.take.length > 0 || !isKing(p)
  return {
    board, turn: s.turn ? 0 : 1, quiet: reset ? 0 : s.quiet + 1, h: [hi, lo],
    past: reset ? [] : [...s.past, keyOf(s.h)],
  }
}

function result(s: State): Result | null {
  if (!canMove(s)) {
    const cells = DARK.filter((c) => s.board[c] && seatOf(s.board[c]) === s.turn)
    return { winners: [s.turn ? 0 : 1], why: cells.length ? 'noMoves' : 'noPieces', cells }
  }
  if (s.quiet >= DRAW_PLIES) return { winners: [], why: 'quiet' }
  if (s.past.length >= 4) {
    const key = keyOf(s.h)
    let seen = 0
    for (const k of s.past) if (k === key) seen++
    if (seen >= 2) return { winners: [], why: 'repetition' }
  }
  return null
}

function pieces(s: State): Piece[] {
  const out: Piece[] = []
  for (const c of DARK) {
    const p = s.board[c]
    if (p) out.push({ id: idOf(p), kind: isKing(p) ? 'king' : 'man', seat: seatOf(p), cell: c })
  }
  return out.sort((a, b) => a.id - b.id)
}

/** Each jump is one beat, and the piece it takes goes in the beat after it. */
function steps(s: State, m: Move): Step[] {
  const p = s.board[m.path[0]], id = idOf(p)
  const out: Step[] = []
  let beat = 0
  for (let i = 1; i < m.path.length; i++) {
    out.push({ beat: beat++, do: 'move', id, to: m.path[i], how: m.take.length ? 'jump' : 'step' })
    if (m.take.length) out.push({ beat: beat++, do: 'capture', id: idOf(s.board[m.take[i - 1]]), by: id })
  }
  if (!isKing(p) && rowOf(m.path[m.path.length - 1]) === lastRow(s.turn)) out.push({ beat, do: 'become', id, kind: 'king' })
  return out
}

// A man and a king are worth 70 and 110. Men gain by going forward, by holding the home row, and near the middle.
const MAN = 70, CROWNED = 110
function value(s: State, seat: Seat): number {
  let sum = 0, mine = 0, theirs = 0, kings0 = 0, kings1 = 0
  for (const c of DARK) {
    const p = s.board[c]
    if (!p) continue
    const row = c >> 3, col = c & 7
    const middle = col >= 2 && col <= 5 ? 3 : 0
    if (seatOf(p) === 0) {
      mine++
      if (isKing(p)) { kings0++; sum += CROWNED + middle * 2 + (row >= 2 && row <= 5 ? 5 : 0) }
      else sum += MAN + (7 - row) * 2 + middle + (row === 7 && (col === 2 || col === 6) ? 9 : 0)
    } else {
      theirs++
      if (isKing(p)) { kings1++; sum -= CROWNED + middle * 2 + (row >= 2 && row <= 5 ? 5 : 0) }
      else sum -= MAN + row * 2 + middle + (row === 0 && (col === 1 || col === 5) ? 9 : 0)
    }
  }
  // The side that is ahead wants fewer pieces on the board, and its kings near the others.
  if (mine !== theirs) {
    const lead = mine > theirs ? 1 : -1
    sum += lead * (24 - mine - theirs) * 3
    if (mine + theirs <= 8 && (lead > 0 ? kings0 : kings1) > 0) sum -= lead * spread(s.board)
  }
  sum = Math.max(-1000, Math.min(1000, sum))
  return seat === 0 ? sum : -sum
}

/** How far the kings of both sides stand apart, summed over the nearest pairs. */
function spread(board: number[]): number {
  let sum = 0
  for (const a of DARK) {
    if (!board[a] || !isKing(board[a]) || seatOf(board[a]) !== 0) continue
    for (const b of DARK) {
      if (!board[b] || seatOf(board[b]) !== 1) continue
      sum += Math.max(Math.abs((a >> 3) - (b >> 3)), Math.abs((a & 7) - (b & 7)))
    }
  }
  return sum
}

function explain(s: State, cell: Cell | null): Explain {
  const over = result(s) !== null
  const forced = over ? [] : jumps(s.board, s.turn)
  const now = forced.length ? [{ rule: 'mustJump', cells: [...new Set(forced.map((m) => m.path[0]))] }] : undefined
  const p = cell === null ? 0 : s.board[cell]
  if (!p) return { name: 'board', rule: 'goal', moves: [], ...(now && { now }) }
  const moves = movesOf(s, seatOf(p)).filter((m) => m.path[0] === cell)
  // A piece that cannot move now still shows how it goes.
  const pattern = moves.length ? [] : [...STEP.subarray(cell! * 4 + firstDir(p), cell! * 4 + endDir(p))].filter((c) => c >= 0)
  return {
    name: isKing(p) ? 'king' : 'man', rule: isKing(p) ? 'kingMoves' : 'manMoves',
    moves: [
      ...moves.map((m) => (m.take.length ? { path: m.path, capture: m.take } : { path: m.path })),
      ...pattern.map((c) => ({ path: [cell!, c], faint: true })),
    ],
    ...(now && seatOf(p) === s.turn && { now }),
  }
}

const mv = (path: Cell[], take: Cell[] = []): Move => ({ path, take })
const at = (row: number, col: number): Cell => row * 8 + col
const lessons: Lesson<State, Move>[] = [
  {
    id: 'step', title: 'stepTitle', say: 'stepSay',
    tasks: [
      { start: position(0, [[at(5, 2)], [at(0, 5)]]), show: mv([at(5, 2), at(4, 3)]) },
      { start: position(0, [[at(5, 4), at(6, 1)], [at(0, 1)]]) },
    ],
  },
  {
    id: 'jump', title: 'jumpTitle', say: 'jumpSay',
    tasks: [
      { start: position(0, [[at(5, 2)], [at(4, 3), at(0, 1)]]), show: mv([at(5, 2), at(3, 4)], [at(4, 3)]) },
      { start: position(0, [[at(4, 5), at(7, 0)], [at(3, 4), at(0, 7)]]) },
    ],
  },
  {
    id: 'chain', title: 'chainTitle', say: 'chainSay',
    tasks: [
      { start: position(0, [[at(6, 1)], [at(5, 2), at(3, 4), at(0, 1)]]), show: mv([at(6, 1), at(4, 3), at(2, 5)], [at(5, 2), at(3, 4)]) },
      // Two ways from the first stop on, and one of them goes further.
      {
        start: position(0, [[at(7, 2)], [at(6, 3), at(4, 3), at(4, 5), at(2, 5), at(0, 1)]]),
        good: (_s, m) => m.take.length === 3,
      },
    ],
  },
  {
    id: 'mustJump', title: 'mustJumpTitle', say: 'mustJumpSay',
    tasks: [
      { find: 'mustJump', start: position(0, [[at(5, 0), at(5, 4), at(6, 7)], [at(4, 3), at(1, 6), at(0, 1)]]), show: mv([at(5, 4), at(3, 2)], [at(4, 3)]) },
      { find: 'mustJump', start: position(0, [[at(4, 1), at(5, 6), at(7, 4)], [at(3, 2), at(1, 0), at(0, 7)]]) },
    ],
  },
  {
    id: 'crown', title: 'crownTitle', say: 'crownSay',
    tasks: [
      { start: position(0, [[at(1, 2)], [at(3, 6), at(0, 7)]]), show: mv([at(1, 2), at(0, 1)]), good: (_s, m) => rowOf(m.path[m.path.length - 1]) === 0 },
      // The king jumps backwards.
      { say: 'kingJumpSay', start: position(0, [[], [at(3, 4), at(0, 7)]], [[at(2, 3)], []]) },
    ],
  },
  {
    id: 'match', title: 'matchTitle', say: 'matchSay', tasks: [],
    match: position(0, [[at(5, 0), at(5, 4), at(6, 3), at(6, 7), at(7, 2)], [at(1, 2), at(0, 5), at(2, 7)]]),
  },
]

export const checkers: Game<State, Move> & Hooks<State, Move> = {
  id: 'checkers',
  seats: [2, 2],
  start() {
    const near = DARK.filter((c) => c >= 40), far = DARK.filter((c) => c < 24)
    return position(0, [near, far])
  },
  turn: (s) => s.turn,
  moves: (s) => (result(s) ? [] : movesOf(s, s.turn)),
  apply,
  result,
  pieces: (s) => pieces(s),
  path: (_s, m) => m.path,
  steps,
  same: (a, b) => a.path.length === b.path.length && a.path.every((c, i) => c === b.path[i]),
  value,
  explain,
  lessons,
  key: (s) => keyOf(s.h),
  loud: (_s, m) => m.take.length > 0,
  quick: (s) => movesOf(s, s.turn),
  worth: (kind) => (kind === 'king' ? 1.5 : 1),
  tune: { random: 0.17, noise: 40, careful: 0.52, spread: 30, slip: 0.1 },
}
