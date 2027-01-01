/**
 * Ludo for two to four, four runners each. A 6 brings a runner in, and a 6 rolls again, at most three rolls in a row.
 * Rolling is a move. When no runner can use the roll, the same move also ends the turn.
 *
 * Every seat has a corner. Two seats sit in the corners 0 and 2, across from each other. Three and four sit in 0, 1, 2 and 3.
 * Cells: 0 to 51 the way around, in running order. Corner c comes in on cell 13 * c and runs 50 cells further.
 * 60 + 10 * c + 0 to 4: the lane to the goal. 60 + 10 * c + 5: the goal, which holds all four.
 * 100 + 10 * c + 0 to 3: the bench. 200: the dice, the cell to tap for a roll.
 * Ids: seat * 4 + number of the runner, and 99 for the dice, whose kind 'dice4' names the side on top.
 * Any number of runners may share a cell. The ground puts them side by side.
 */
import type { Cell, Explain, Game, Lesson, Piece, Result, Seat, Step } from '../../contract.ts'
import type { Hooks } from '../search.ts'
import { rng } from '../rng.ts'
import { think } from './think.ts'

/** How far a runner has come: -1 on the bench, 0 to 50 on the way, 51 to 55 in the lane, 56 in the goal. */
export type LudoState = {
  at: number[][]; turn: Seat
  /** The roll that has to be used, or 0 before rolling. */ dice: number
  /** The side on top, also after the roll is used. */ face: number
  /** Rolls in this turn. */ rolls: number
  /** State of the generator. `guess` changes it. */ luck: number
}
export type LudoMove = { do: 'roll' } | { do: 'run'; runner: number }

export const GOAL = 56, LAST = 50
const DICE = 200, DICE_ID = 99, ROLLS = 3
/** The cells where runners enter, and one more in each quarter. */
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47])

export const corner = (seat: number, seats: number): number => (seats === 2 ? seat * 2 : seat)
export function cellOf(at: number, seat: number, seats: number, runner: number): Cell {
  const c = corner(seat, seats)
  return at < 0 ? 100 + c * 10 + runner : at <= LAST ? (c * 13 + at) % 52 : 60 + c * 10 + at - LAST - 1
}
const place = (s: LudoState, seat: number, runner: number): Cell => cellOf(s.at[seat][runner], seat, s.at.length, runner)
export const isSafe = (at: number, seat: number, seats: number): boolean => at > LAST || SAFE.has(cellOf(at, seat, seats, 0))
/** Where a runner gets with a roll, or -1 when it cannot use it. */
export const goal = (at: number, dice: number): number => (at < 0 ? (dice === 6 ? 0 : -1) : at + dice <= GOAL ? at + dice : -1)
/** Runners of others that stand where `seat` would arrive. */
export function caught(s: LudoState, seat: number, at: number): [seat: number, runner: number][] {
  const seats = s.at.length
  if (isSafe(at, seat, seats)) return []
  const cell = cellOf(at, seat, seats, 0)
  return s.at.flatMap((list, other) => (other === seat ? [] : list.flatMap((a, r) => (a >= 0 && a <= LAST && cellOf(a, other, seats, r) === cell ? [[other, r] as [number, number]] : []))))
}
const won = (s: LudoState): number => s.at.findIndex((list) => list.every((a) => a === GOAL))

/** Runners that can use the roll. Of several on one cell only the first, because they are the same move. */
function runners(s: LudoState, dice = s.dice): number[] {
  const own = s.at[s.turn]
  return own.flatMap((a, r) => (goal(a, dice) >= 0 && (a < 0 || own.indexOf(a) === r) ? [r] : []))
}
const moves = (s: LudoState): LudoMove[] =>
  won(s) >= 0 ? [] : s.dice ? runners(s).map((runner) => ({ do: 'run', runner })) : [{ do: 'roll' }]

/** After a roll is used or lost: the same seat again after a 6, otherwise the next one. */
function pass(s: LudoState): LudoState {
  const again = s.face === 6 && s.rolls < ROLLS
  return again ? { ...s, dice: 0 } : { ...s, dice: 0, rolls: 0, turn: ((s.turn + 1) % s.at.length) as Seat }
}
function throwDice(s: LudoState): LudoState {
  const random = rng(s.luck), face = 1 + Math.floor(random() * 6)
  return { ...s, luck: Math.floor(random() * 4294967296), dice: face, face, rolls: s.rolls + 1 }
}
function apply(s: LudoState, m: LudoMove): LudoState {
  if (m.do === 'roll') {
    const next = throwDice(s)
    return runners(next).length ? next : pass(next)
  }
  const to = goal(s.at[s.turn][m.runner], s.dice), at = s.at.map((list) => list.slice())
  for (const [seat, r] of caught(s, s.turn, to)) at[seat][r] = -1
  at[s.turn][m.runner] = to
  const next = { ...s, at }
  return won(next) >= 0 ? { ...next, dice: 0 } : pass(next)
}
function result(s: LudoState): Result | null {
  const seat = won(s)
  return seat < 0 ? null : { winners: [seat as Seat], why: 'allHome', cells: [cellOf(GOAL, seat, s.at.length, 0)] }
}

/** The way done, with an extra for each runner that has come in or is home. */
export const progress = (list: number[]): number => list.reduce((n, a) => n + (a < 0 ? 0 : 12 + a + (a === GOAL ? 10 : a > LAST ? 5 : 0)), 0)
function value(s: LudoState, seat: Seat): number {
  const own = progress(s.at[seat]), others = s.at.reduce((n, list, i) => (i === seat ? n : n + progress(list)), 0)
  return ((own - others / (s.at.length - 1)) / 312) * 950
}

/** A position for lessons and tests, from how far each runner has come. */
export function position(at: number[][], dice = 0, luck = 1, turn: Seat = 0): LudoState {
  return { at, turn, dice, face: dice || 6, rolls: dice ? 1 : 0, luck }
}

const run = (runner: number): LudoMove => ({ do: 'run', runner })
const lessons: Lesson<LudoState, LudoMove>[] = [
  { id: 'start', title: 'startTitle', say: 'startSay', tasks: [
    { start: position([[-1, -1, -1, -1], [-1, 3, -1, -1]]), show: { do: 'roll' } },
    { start: position([[-1, -1, -1, -1], [-1, 3, -1, -1]], 6) },
  ] },
  { id: 'run', title: 'runTitle', say: 'runSay', tasks: [
    { start: position([[0, -1, -1, -1], [-1, 3, -1, -1]], 4), show: run(0) },
    { start: position([[9, 20, -1, -1], [-1, 3, -1, -1]], 3) },
  ] },
  // Seat 1 comes in on cell 26, so its runner at 40 stands on cell 14.
  { id: 'catch', title: 'catchTitle', say: 'catchSay', tasks: [
    { start: position([[10, 30, -1, -1], [40, 2, -1, -1]], 4), show: run(0), good: (s, m) => m.do === 'run' && caught(s, 0, goal(s.at[0][m.runner], s.dice)).length > 0 },
    { start: position([[3, 27, 15, -1], [6, 44, 1, -1]], 5), good: (s, m) => m.do === 'run' && caught(s, 0, goal(s.at[0][m.runner], s.dice)).length > 0 },
  ] },
  { id: 'safe', title: 'safeTitle', say: 'safeSay', tasks: [
    { start: position([[5, 16, 30, -1], [29, 0, -1, -1]], 3), show: run(0), good: (s, m) => m.do === 'run' && isSafe(s.at[0][m.runner] + s.dice, 0, 2) },
    { start: position([[28, 9, 17, -1], [33, 41, -1, -1]], 6), good: (s, m) => m.do === 'run' && isSafe(Math.max(0, s.at[0][m.runner] + (s.at[0][m.runner] < 0 ? 1 : s.dice)), 0, 2) },
  ] },
  { id: 'home', title: 'homeTitle', say: 'homeSay', tasks: [
    { start: position([[52, 30, 56, -1], [29, 12, -1, -1]], 4), show: run(0), good: (s, m) => m.do === 'run' && s.at[0][m.runner] + s.dice === GOAL },
    { start: position([[54, 53, 11, 56], [29, 12, -1, -1]], 3), good: (s, m) => m.do === 'run' && s.at[0][m.runner] + s.dice === GOAL },
  ] },
  { id: 'match', title: 'matchTitle', say: 'matchSay', tasks: [], match: position([[56, 56, 44, 36], [56, 56, 30, 38]], 0, 7) },
]

const diceKind = (face: number) => `dice${face}`
export const ludo: Game<LudoState, LudoMove> & Hooks<LudoState, LudoMove> = {
  id: 'ludo',
  seats: [2, 4],
  start: (seed, seats) => ({ at: Array.from({ length: seats }, () => [-1, -1, -1, -1]), turn: 0, dice: 0, face: 6, rolls: 0, luck: Math.floor(rng(seed)() * 4294967296) }),
  turn: (s) => s.turn,
  moves,
  apply,
  result,
  pieces: (s) => [
    ...s.at.flatMap((list, seat) => list.map((_, r): Piece => ({ id: seat * 4 + r, kind: 'runner', seat: seat as Seat, cell: place(s, seat, r) }))),
    { id: DICE_ID, kind: diceKind(s.face), seat: null, cell: DICE },
  ],
  path(s, m) {
    return m.do === 'roll' ? [DICE] : [place(s, s.turn, m.runner), cellOf(goal(s.at[s.turn][m.runner], s.dice), s.turn, s.at.length, m.runner)]
  },
  steps(s, m) {
    const seats = s.at.length
    if (m.do === 'roll') {
      const next = throwDice(s)
      const out: Step[] = [{ beat: 0, do: 'dice', value: next.face }, { beat: 0, do: 'become', id: DICE_ID, kind: diceKind(next.face) }]
      if (!runners(next).length && pass(next).turn !== s.turn) out.push({ beat: 1, do: 'pass', seat: s.turn })
      return out
    }
    const from = s.at[s.turn][m.runner], to = goal(from, s.dice), id = s.turn * 4 + m.runner, out: Step[] = []
    for (let a = from + 1, beat = 0; a <= to; a++, beat++) out.push({ beat, do: 'move', id, to: cellOf(a, s.turn, seats, m.runner), how: from < 0 ? 'jump' : 'step' })
    for (const [seat, r] of caught(s, s.turn, to)) {
      const other = seat * 4 + r
      // A tackled runner goes back to its bench.
      out.push({ beat: to - from, do: 'capture', id: other, by: id })
      out.push({ beat: to - from + 1, do: 'add', piece: { id: other, kind: 'runner', seat: seat as Seat, cell: cellOf(-1, seat, seats, r) } })
    }
    return out.sort((a, b) => a.beat - b.beat)
  },
  same: (a, b) => a.do === b.do && (a.do !== 'run' || b.do !== 'run' || a.runner === b.runner),
  value,
  guess: (s, _, seed) => ({ ...s, luck: seed >>> 0 }),
  explain(s, cell): Explain {
    const over = won(s) >= 0, seats = s.at.length
    const now: { rule: string; cells: Cell[] }[] = over ? [] : s.dice ? [] : [{ rule: s.rolls ? 'rollAgain' : 'mustRoll', cells: [DICE] }]
    const all = s.dice ? moves(s) : []
    const show = all.flatMap((m) => {
      if (m.do === 'roll') return []
      const from = s.at[s.turn][m.runner], to = goal(from, s.dice), path = [cellOf(from, s.turn, seats, m.runner)]
      for (let a = from + 1; a <= to; a++) path.push(cellOf(a, s.turn, seats, m.runner))
      return [{ path, ...(caught(s, s.turn, to).length ? { capture: [cellOf(to, s.turn, seats, 0)] } : {}) }]
    })
    const take = show.filter((x) => 'capture' in x).map((x) => x.path[0])
    if (take.length) now.push({ rule: 'canCatch', cells: take })
    if (cell === DICE) return { name: 'dice', rule: 'diceRule', moves: [], now }
    const who = s.at.findIndex((list, seat) => list.some((_, r) => place(s, seat, r) === cell))
    if (cell === null || who < 0) return { name: 'board', rule: 'goal', moves: show, now }
    const at = s.at[who].find((_, r) => place(s, who, r) === cell)!
    return {
      name: 'runner', rule: at < 0 ? 'benchRule' : at === GOAL ? 'homeRule' : at > LAST ? 'laneRule' : isSafe(at, who, seats) ? 'safeRule' : 'runnerRule',
      moves: show.filter((x) => x.path[0] === cell), now,
    }
  },
  lessons,
  think,
  extra(s, m) {
    const next = apply(s, m)
    return won(next) < 0 && next.turn === s.turn && !next.dice && next.rolls > 0 ? { rule: 'rollAgain', cells: [DICE] } : null
  },
  why(s, m) {
    if (m.do === 'roll') return s.rolls ? 'rollAgain' : 'mustRoll'
    const from = s.at[s.turn][m.runner], to = goal(from, s.dice)
    if (caught(s, s.turn, to).length) return 'takes'
    return from < 0 ? 'comesIn' : to === GOAL ? 'home' : isSafe(to, s.turn, s.at.length) ? 'safe' : 'good'
  },
}
