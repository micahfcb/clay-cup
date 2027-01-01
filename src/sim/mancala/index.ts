/**
 * Mancala (Kalah): 6 pits and a goal for each side, 4 stones in a pit.
 * Cells run against the clock: 0 to 5 are the pits of seat 0 from left to right, 6 is its goal at the right,
 * 7 to 12 are the pits of seat 1 from right to left, 13 is its goal at the left. Pit c lies across from pit 12 - c.
 * A stone keeps its id. `stack` is its place in the pit, 0 came first. Stones belong to nobody, so their seat is null.
 */
import type { Cell, Explain, Game, Lesson, Result, Seat, Step } from '../../contract.ts'
import type { Hooks } from '../search.ts'

/** Stone ids in each of the 14 cells. */
export type MancalaState = { pits: number[][]; turn: Seat }
export type MancalaMove = { pit: Cell }

const GOAL = [6, 13]
const PITS = [[0, 1, 2, 3, 4, 5], [7, 8, 9, 10, 11, 12]]

/** Where each stone of the pit goes, in order. The goal of the other side is left out. */
function sow(s: MancalaState, pit: Cell): Cell[] {
  const skip = GOAL[1 - s.turn], out: Cell[] = []
  let at = pit
  for (let i = s.pits[pit].length; i > 0; i--) {
    at = (at + 1) % 14
    if (at === skip) at = (at + 1) % 14
    out.push(at)
  }
  return out
}
/** The pit across that is captured with this move, or -1. */
function taken(s: MancalaState, pit: Cell, cells: Cell[]): Cell {
  const last = cells[cells.length - 1]
  if (!PITS[s.turn].includes(last)) return -1
  // Empty before the last stone: nothing there at the start and passed only once, or it is the pit that was just emptied.
  const before = last === pit ? cells.length - 13 : s.pits[last].length + (cells.length > 13 ? 1 : 0)
  const across = 12 - last
  return before === 0 && s.pits[across].length + (cells.includes(across) ? 1 : 0) > 0 ? across : -1
}
type Play = { next: MancalaState; steps: Step[]; again: boolean; take: Cell }
function play(s: MancalaState, pit: Cell, withSteps: boolean): Play {
  const cells = sow(s, pit), take = taken(s, pit, cells)
  const pits = s.pits.map((p) => p.slice()), steps: Step[] = []
  const goal = GOAL[s.turn]
  let beat = 0
  pits[pit] = []
  s.pits[pit].forEach((id, i) => {
    pits[cells[i]].push(id)
    if (withSteps) steps.push({ beat: beat++, do: 'move', id, to: cells[i], how: 'jump' })
  })
  const empty = (from: Cell, to: Cell) => {
    for (const id of pits[from]) {
      pits[to].push(id)
      if (withSteps) steps.push({ beat, do: 'move', id, to, how: 'slide' })
    }
    pits[from] = []
  }
  if (take >= 0) { empty(12 - take, goal); empty(take, goal); beat++ }
  // When one side has no stones left, the rest goes to the side where it lies.
  if (PITS.some((side) => side.every((c) => !pits[c].length)))
    for (const seat of [0, 1]) for (const c of PITS[seat]) empty(c, GOAL[seat])
  const again = cells[cells.length - 1] === goal
  return { next: { pits, turn: again ? s.turn : ((1 - s.turn) as Seat) }, steps, again, take }
}

const over = (s: MancalaState) => PITS.every((side) => side.every((c) => !s.pits[c].length))
function result(s: MancalaState): Result | null {
  if (!over(s)) return null
  const a = s.pits[6].length, b = s.pits[13].length
  if (a === b) return { winners: [], why: 'sameStones', cells: [6, 13] }
  return { winners: [a > b ? 0 : 1], why: 'moreStones', cells: [a > b ? 6 : 13] }
}
const moves = (s: MancalaState): MancalaMove[] => {
  const out: MancalaMove[] = []
  // From the goal backwards: moves that can end in the goal come first, which helps the search.
  for (let i = 5; i >= 0; i--) { const pit = PITS[s.turn][i]; if (s.pits[pit].length) out.push({ pit }) }
  return out
}

/** Stones in the goal decide. Stones on the own side will mostly stay there. The side to move gains from pits that reach the goal exactly. */
function value(s: MancalaState, seat: Seat): number {
  const a = s.pits[6].length, b = s.pits[13].length
  let sideA = 0, sideB = 0, ready = 0
  for (let i = 0; i < 6; i++) {
    sideA += s.pits[i].length
    sideB += s.pits[7 + i].length
    const own = s.pits[PITS[s.turn][i]].length
    if (own === 6 - i) ready++
  }
  const half = (a + b + sideA + sideB) / 2
  let sum = (a - b) * 20 + (sideA - sideB) * 5 + (s.turn === 0 ? 6 : -6) * ready
  if (a > half) sum += 300
  if (b > half) sum -= 300
  sum = Math.max(-950, Math.min(950, sum))
  return seat === 0 ? sum : -sum
}

/** A position from the number of stones in each cell, with seat 0 to move. */
export function position(counts: number[], turn: Seat = 0): MancalaState {
  let id = 0
  return { pits: counts.map((n) => Array.from({ length: n }, () => id++)), turn }
}

const again = (s: MancalaState, m: MancalaMove) => play(s, m.pit, false).again
const takes = (s: MancalaState, m: MancalaMove) => play(s, m.pit, false).take >= 0
const lessons: Lesson<MancalaState, MancalaMove>[] = [
  { id: 'sow', title: 'sowTitle', say: 'sowSay', tasks: [
    { start: position([0, 0, 3, 0, 0, 0, 0, 0, 2, 0, 0, 2, 0, 0]), show: { pit: 2 } },
    { start: position([2, 0, 0, 0, 4, 0, 1, 1, 1, 0, 0, 2, 0, 0]) },
  ] },
  { id: 'again', title: 'againTitle', say: 'againSay', tasks: [
    { start: position([2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 2, 0, 0, 0]), show: { pit: 4 }, good: again },
    { start: position([1, 0, 4, 1, 0, 3, 2, 1, 2, 0, 2, 0, 1, 1]), good: again },
  ] },
  { id: 'take', title: 'takeTitle', say: 'takeSay', tasks: [
    { start: position([1, 0, 0, 0, 3, 0, 0, 0, 1, 0, 0, 4, 0, 0]), show: { pit: 0 }, good: takes },
    { start: position([3, 2, 1, 0, 0, 2, 2, 0, 1, 5, 0, 1, 0, 3]), good: takes },
  ] },
  { id: 'match', title: 'matchTitle', say: 'matchSay', tasks: [], match: position([2, 2, 2, 2, 2, 2, 0, 2, 2, 2, 2, 2, 2, 0]) },
]

export const mancala: Game<MancalaState, MancalaMove> & Hooks<MancalaState, MancalaMove> = {
  id: 'mancala',
  seats: [2, 2],
  start: () => position([4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0]),
  turn: (s) => s.turn,
  moves,
  apply: (s, m) => play(s, m.pit, false).next,
  result,
  pieces: (s) => s.pits.flatMap((p, cell) => p.map((id, stack) => ({ id, kind: 'stone', seat: null, cell, stack }))),
  path: (_, m) => [m.pit],
  steps: (s, m) => play(s, m.pit, true).steps,
  same: (a, b) => a.pit === b.pit,
  value,
  explain(s, cell): Explain {
    const all = moves(s).map((m) => ({ m, ...play(s, m.pit, false) }))
    const show = ({ m, take }: (typeof all)[number]) => ({ path: [m.pit, ...sow(s, m.pit)], ...(take >= 0 ? { capture: [take] } : {}) })
    const extra = all.filter((x) => x.again).map((x) => x.m.pit), take = all.filter((x) => x.take >= 0).map((x) => x.m.pit)
    const now = [...(extra.length ? [{ rule: 'extraTurn', cells: extra }] : []), ...(take.length ? [{ rule: 'canTake', cells: take }] : [])]
    if (cell === null) return { name: 'board', rule: 'goal', moves: all.map(show), now }
    if (GOAL.includes(cell)) return { name: 'store', rule: 'storeRule', moves: [], now }
    const own = all.filter((x) => x.m.pit === cell)
    return { name: 'pit', rule: PITS[s.turn].includes(cell) ? 'pitRule' : 'otherPit', moves: own.map(show), now: now.filter((n) => n.cells.includes(cell)).map((n) => ({ ...n, cells: [cell] })) }
  },
  lessons,
  // Measured with scripts/balance.ts.
  tune: { random: 0.22, noise: 75, miss: 0.39, blur: 72, spread: 70 },
  key: (s) => s.turn + s.pits.map((p) => p.length).join(),
  loud: (s, m) => { const cells = sow(s, m.pit); return cells[cells.length - 1] === GOAL[s.turn] || taken(s, m.pit, cells) >= 0 },
  /** Own pits that the other side could take with its next move, when three stones or more are lost. */
  danger(s, m) {
    const { next, again } = play(s, m.pit, false)
    if (again || over(next)) return []
    return [...new Set(moves(next).map((x) => play(next, x.pit, false).take).filter((pit) => pit >= 0 && next.pits[pit].length >= 3))]
  },
  extra(s, m) {
    const { next, again } = play(s, m.pit, false)
    return again && !over(next) ? { rule: 'extraTurn', cells: [GOAL[s.turn]] } : null
  },
  why(s, m) {
    const { again, take } = play(s, m.pit, false)
    return take >= 0 ? 'takes' : again ? 'again' : 'good'
  },
}
