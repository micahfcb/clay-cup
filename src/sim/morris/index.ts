/**
 * Nine men's morris: place, move along the lines, fly with three.
 * Cells: the 24 points in reading order from the far left, as seen from seat 0:
 *
 *    0 ------- 1 ------- 2
 *    |   3 --- 4 --- 5   |
 *    |   |  6  7  8  |   |
 *    9 -10 -11    12-13 -14
 *    |   | 15 16 17  |   |
 *    |   18 -- 19 - 20   |
 *   21 ------ 22 ------ 23
 *
 * 24 to 32 and 33 to 41: the benches of seat 0 and seat 1, where players stand who are not placed yet.
 * A move that closes a mill has the taken player as its last stop, so `path` is [to], [from, to], [to, taken] or [from, to, taken].
 */
import type { Cell, Explain, Game, Lesson, Result, Seat, Step } from '../../contract.ts'
import type { Hooks } from '../search.ts'

/** `board` holds ids, -1 is empty. Ids 0 to 8 belong to seat 0, 9 to 17 to seat 1. */
export type MorrisState = {
  board: number[]; /** Players still on the bench. */ hand: [number, number]; turn: 0 | 1
  /** Plies since the last mill, counted after the placing. */ quiet: number
  /** Positions since the last mill or placing. */ past: string[]
}
/** `from` is -1 when placing, `take` is -1 without a mill. */
export type MorrisMove = { from: Cell; to: Cell; take: Cell }

const BENCH = 24, QUIET = 100
const MILLS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23],
  [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23],
]
const POINTS = Array.from({ length: 24 }, (_, c) => c)
const MILLS_OF = POINTS.map((c) => MILLS.filter((m) => m.includes(c)))
/** Neighbours along the lines. */
const NEXT = POINTS.map((c) => MILLS_OF[c].flatMap((m) => { const i = m.indexOf(c); return [m[i - 1], m[i + 1]].filter((x) => x !== undefined) }))
/** Crossings first. */
const ORDER = [...POINTS].sort((a, b) => NEXT[b].length - NEXT[a].length || a - b)

const seatOf = (id: number): number => (id < 0 ? -1 : id < 9 ? 0 : 1)
const on = (s: MorrisState, seat: number): Cell[] => POINTS.filter((c) => seatOf(s.board[c]) === seat)
const inMill = (board: number[], cell: Cell): boolean => { const who = seatOf(board[cell]); return MILLS_OF[cell].some((m) => m.every((c) => seatOf(board[c]) === who)) }
/** Would a player of `who` on `to` close a mill, when the one on `from` has left? */
const closes = (board: number[], who: number, from: Cell, to: Cell): boolean =>
  MILLS_OF[to].some((m) => m.every((c) => c === to || (c !== from && seatOf(board[c]) === who)))
/** Who can be taken: players outside a mill, or anyone when all stand in mills. */
function victims(board: number[], who: number): Cell[] {
  const all = POINTS.filter((c) => seatOf(board[c]) === who), free = all.filter((c) => !inMill(board, c))
  return free.length ? free : all
}
const flies = (s: MorrisState, seat: number): boolean => s.hand[seat] === 0 && on(s, seat).length === 3

/** All steps of one seat, without the choice of whom to take. */
function strides(s: MorrisState, seat: number): { from: Cell; to: Cell; mill: boolean }[] {
  const out: { from: Cell; to: Cell; mill: boolean }[] = []
  const add = (from: Cell, to: Cell) => { if (s.board[to] < 0) out.push({ from, to, mill: closes(s.board, seat, from, to) }) }
  if (s.hand[seat] > 0) for (const to of ORDER) add(-1, to)
  else {
    const own = on(s, seat), fly = own.length === 3
    for (const from of own) for (const to of fly ? ORDER : NEXT[from]) add(from, to)
  }
  return out
}
function movesOf(s: MorrisState): MorrisMove[] {
  const mills: MorrisMove[] = [], plain: MorrisMove[] = []
  let prey: Cell[] | null = null
  for (const { from, to, mill } of strides(s, s.turn)) {
    if (!mill) plain.push({ from, to, take: -1 })
    else for (const take of (prey ??= victims(s.board, 1 - s.turn))) mills.push({ from, to, take })
  }
  return [...mills, ...plain]
}
const keyOf = (s: { board: number[]; turn: number }) => s.turn + s.board.map((id) => '.ox'[seatOf(id) + 1]).join('')
function apply(s: MorrisState, m: MorrisMove): MorrisState {
  const board = s.board.slice(), hand: [number, number] = [s.hand[0], s.hand[1]], turn = (1 - s.turn) as 0 | 1
  if (m.from < 0) board[m.to] = s.turn * 9 + 9 - hand[s.turn]--
  else { board[m.to] = board[m.from]; board[m.from] = -1 }
  if (m.take >= 0) board[m.take] = -1
  const placing = hand[0] + hand[1] > 0, fresh = placing || m.take >= 0
  const next = { board, hand, turn, quiet: fresh ? 0 : s.quiet + 1, past: [] as string[] }
  if (!placing) next.past = fresh || m.from < 0 ? [keyOf(next)] : [...s.past, keyOf(next)]
  return next
}
function result(s: MorrisState): Result | null {
  const own = on(s, s.turn), other = (1 - s.turn) as Seat
  if (own.length + s.hand[s.turn] < 3) return { winners: [other], why: 'tooFew', cells: own }
  if (s.hand[s.turn] === 0 && own.length > 3 && !own.some((c) => NEXT[c].some((n) => s.board[n] < 0))) return { winners: [other], why: 'noMoves', cells: own }
  if (s.past.length >= 3) {
    const now = s.past[s.past.length - 1]
    let seen = 0
    for (const k of s.past) if (k === now) seen++
    if (seen >= 3) return { winners: [], why: 'repetition' }
  }
  return s.quiet >= QUIET ? { winners: [], why: 'tooLong' } : null
}

/** Players count most. Then lines with two and a free third place, closed mills, mills that open and shut, and room to move. */
function value(s: MorrisState, seat: Seat): number {
  const placing = s.hand[0] + s.hand[1] > 0
  let sum = 0
  for (const who of [0, 1]) {
    const own = on(s, who)
    let v = (own.length + s.hand[who]) * 95, room = 0
    for (const m of MILLS) {
      const n = m.reduce((k, c) => k + (seatOf(s.board[c]) === who ? 1 : 0), 0)
      if (n === 3) v += 18
      else if (n === 2) {
        const hole = m.find((c) => seatOf(s.board[c]) !== who)!
        if (s.board[hole] >= 0) continue
        v += 12
        // Another own player beside the gap closes it next turn. If it comes out of a mill, each move there and back takes one.
        const ready = NEXT[hole].filter((c) => !m.includes(c) && seatOf(s.board[c]) === who)
        if (!placing && ready.length) v += ready.some((c) => inMill(s.board, c)) ? 55 : 22
      }
    }
    for (const c of own) for (const n of NEXT[c]) if (s.board[n] < 0) room++
    v += own.length === 3 && !placing ? 40 : room * (placing ? 2 : 4)
    sum += who === 0 ? v : -v
  }
  sum = Math.max(-950, Math.min(950, sum))
  return seat === 0 ? sum : -sum
}

/** A position for lessons and tests: the points of each side and the players on the benches. */
export function position(own: Cell[], other: Cell[], hand: [number, number] = [0, 0], turn: 0 | 1 = 0): MorrisState {
  const board = Array<number>(24).fill(-1)
  own.forEach((c, i) => { board[c] = i })
  other.forEach((c, i) => { board[c] = 9 + i })
  return { board, hand, turn, quiet: 0, past: [] }
}

const mill = (_: MorrisState, m: MorrisMove) => m.take >= 0
const lessons: Lesson<MorrisState, MorrisMove>[] = [
  { id: 'place', title: 'placeTitle', say: 'placeSay', tasks: [
    { start: position([], [], [9, 9]), show: { from: -1, to: 4, take: -1 } },
    { start: position([4], [19], [8, 8]) },
  ] },
  { id: 'mill', title: 'millTitle', say: 'millSay', tasks: [
    { start: position([0, 1], [13, 19], [7, 7]), show: { from: -1, to: 2, take: 13 }, good: mill },
    { start: position([10, 11, 5], [1, 16, 22], [6, 6]), good: mill },
  ] },
  { id: 'slide', title: 'slideTitle', say: 'slideSay', tasks: [
    { start: position([0, 1, 14, 16], [5, 9, 18, 22]), show: { from: 14, to: 2, take: 5 }, good: mill },
    { start: position([3, 10, 19, 12], [1, 8, 21, 17]), good: mill },
  ] },
  { id: 'fly', title: 'flyTitle', say: 'flySay', tasks: [
    { start: position([0, 1, 20], [8, 9, 18, 22]), show: { from: 20, to: 2, take: 8 }, good: mill },
    { start: position([7, 15, 17], [1, 5, 10, 21]), good: mill },
  ] },
  { id: 'match', title: 'matchTitle', say: 'matchSay', tasks: [], match: position([4, 9, 20], [10, 13, 22], [2, 2]) },
]

export const morris: Game<MorrisState, MorrisMove> & Hooks<MorrisState, MorrisMove> = {
  id: 'morris',
  seats: [2, 2],
  start: () => position([], [], [9, 9]),
  turn: (s) => s.turn,
  moves: (s) => (result(s) ? [] : movesOf(s)),
  apply,
  result,
  pieces: (s) => [
    ...s.board.flatMap((id, cell) => (id < 0 ? [] : [{ id, kind: 'player', seat: seatOf(id) as Seat, cell }])),
    ...[0, 1].flatMap((seat) => Array.from({ length: s.hand[seat] }, (_, i) => { const id = seat * 9 + 8 - i; return { id, kind: 'player', seat: seat as Seat, cell: BENCH + id } })),
  ],
  path: (_, m) => [...(m.from < 0 ? [] : [m.from]), m.to, ...(m.take < 0 ? [] : [m.take])],
  steps(s, m) {
    const id = m.from < 0 ? s.turn * 9 + 9 - s.hand[s.turn] : s.board[m.from]
    const out: Step[] = [{ beat: 0, do: 'move', id, to: m.to, how: m.from < 0 ? 'drop' : flies(s, s.turn) && !NEXT[m.from].includes(m.to) ? 'jump' : 'slide' }]
    if (m.take >= 0) {
      const cells = MILLS_OF[m.to].filter((l) => l.every((c) => c === m.to || (c !== m.from && seatOf(s.board[c]) === s.turn))).flat()
      out.push({ beat: 1, do: 'line', cells: [...new Set(cells)] }, { beat: 2, do: 'capture', id: s.board[m.take], by: id })
    }
    return out
  },
  same: (a, b) => a.from === b.from && a.to === b.to && a.take === b.take,
  value,
  explain(s, cell): Explain {
    const over = result(s) !== null
    const show = (seat: number) => over ? [] : strides(s, seat).map(({ from, to, mill }) => ({
      from, path: from < 0 ? [to] : [from, to], ...(mill ? { capture: victims(s.board, 1 - seat) } : {}),
    }))
    const clean = (list: ReturnType<typeof show>) => list.map(({ path, capture }) => (capture ? { path, capture } : { path }))
    const gaps = (seat: number) => over ? [] : [...new Set(strides(s, seat).filter((x) => x.mill).map((x) => x.to))]
    const mine = gaps(s.turn), theirs = gaps(1 - s.turn)
    const now = [...(mine.length ? [{ rule: 'canMill', cells: mine }] : []), ...(theirs.length ? [{ rule: 'mustBlock', cells: theirs }] : [])]
    if (cell !== null && cell >= BENCH) return { name: 'player', rule: 'placeRule', moves: clean(show(cell < BENCH + 9 ? 0 : 1)), now }
    if (cell === null || s.board[cell] < 0) return { name: 'board', rule: 'goal', moves: [], now }
    const seat = seatOf(s.board[cell])
    if (inMill(s.board, cell)) now.push({ rule: 'inMill', cells: [...new Set(MILLS_OF[cell].filter((m) => m.every((c) => seatOf(s.board[c]) === seat)).flat())] })
    const own = clean(show(seat).filter((x) => x.from === cell))
    // A player that cannot move now still shows how it goes.
    const pattern = over || own.length || s.hand[seat] > 0 ? [] : NEXT[cell].map((c) => ({ path: [cell, c], faint: true }))
    return {
      name: 'player', rule: s.hand[seat] > 0 ? 'waitRule' : flies(s, seat) ? 'flyRule' : 'slideRule',
      moves: [...own, ...pattern], now,
    }
  },
  lessons,
  // Measured with scripts/balance.ts.
  tune: { random: 0.5, noise: 170, miss: 0.45, blur: 145, spread: 250 },
  key: (s) => keyOf(s) + s.hand[0] + s.hand[1],
  loud: (_, m) => m.take >= 0,
  quick: movesOf,
  why(s, m) {
    if (m.take >= 0) return 'takes'
    return strides(s, 1 - s.turn).some((x) => x.mill && x.to === m.to) ? 'blocks' : null
  },
}
