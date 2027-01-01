/** The computer player for ludo. It knows the board and the roll on the table, never the next rolls. */
import type { Level } from '../../contract.ts'
import { mix, pick, rng } from '../rng.ts'
import { caught, cellOf, corner, goal, isSafe, LAST, ludo, progress, type LudoMove, type LudoState } from './index.ts'

type Run = Extract<LudoMove, { do: 'run' }>

/** Chance that one of the others hits this runner before its next turn. A 6 rolls again, so 7 to 11 away counts a little too. */
function risk(at: number[][], seat: number, a: number): number {
  const seats = at.length
  if (a < 0 || isSafe(a, seat, seats)) return 0
  const cell = cellOf(a, seat, seats, 0)
  let free = 1
  for (let other = 0; other < seats; other++) {
    if (other === seat) continue
    const there = (cell - corner(other, seats) * 13 + 52) % 52
    if (there > LAST) continue
    let hits = 0
    for (let d = 1; d <= 12; d++) if (at[other].includes(there - d) && there - d >= 0) hits += d <= 6 ? 1 : 1 / 6
    if (there < 6 && there > 0 && at[other].includes(-1)) hits += 1 / 6
    free *= Math.max(0, 1 - hits / 6)
  }
  return 1 - free
}
/** How good the board is for `seat`, when the others move next. */
function judge(at: number[][], seat: number, care: number): number {
  let v = 0
  for (const a of at[seat]) v += -care * risk(at, seat, a) * (a + 14)
  at.forEach((list, i) => { v += i === seat ? progress(list) : -progress(list) / (at.length - 1) })
  // Runners just behind another team can catch it with the next roll.
  if (care) at.forEach((list, other) => { if (other !== seat) for (const a of list) if (a >= 0 && a <= LAST) v += 0.25 * lone(at, other, a, seat) * (a + 14) })
  return v
}
function lone(at: number[][], seat: number, a: number, hunter: number): number {
  if (isSafe(a, seat, at.length)) return 0
  const there = (cellOf(a, seat, at.length, 0) - corner(hunter, at.length) * 13 + 52) % 52
  if (there > LAST) return 0
  let hits = 0
  for (let d = 1; d <= 6; d++) if (there - d >= 0 && at[hunter].includes(there - d)) hits++
  return hits / 6
}
function after(s: LudoState, runner: number): number[][] {
  const to = goal(s.at[s.turn][runner], s.dice), at = s.at.map((l) => l.slice())
  for (const [seat, r] of caught(s, s.turn, to)) at[seat][r] = -1
  at[s.turn][runner] = to
  return at
}

/** Plays on quickly with good sense, for a number of plies, and judges what is left. */
function playout(s: LudoState, me: number, plies: number): number {
  for (let i = 0; i < plies; i++) {
    const over = ludo.result(s)
    if (over) return over.winners[0] === me ? 400 : -400
    if (!s.dice) { s = ludo.apply(s, { do: 'roll' }); continue }
    let best = -Infinity, found = ludo.moves(s)[0]
    for (const m of ludo.moves(s) as Run[]) { const v = judge(after(s, m.runner), s.turn, 1); if (v > best) { best = v; found = m } }
    s = ludo.apply(s, found)
  }
  return judge(s.at, me, s.turn === me ? 0 : 0.5)
}

/** How often a level takes any runner, whether it sees danger, how badly it compares, and how many turns it tries out. */
const STYLE = {
  1: { slip: 0.35, care: 0, blur: 12, tries: 0 }, 2: { slip: 0.3, care: 0.05, blur: 6, tries: 0 },
  3: { slip: 0.1, care: 1, blur: 4, tries: 0 }, 4: { slip: 0, care: 1, blur: 0, tries: 100 },
}
export function think(s: LudoState, level: Level, seed: number, until: () => boolean): LudoMove {
  const all = ludo.moves(s), random = rng(seed)
  if (all.length === 1) return all[0]
  const { slip, care, blur, tries } = STYLE[level]
  if (random() < slip) return pick(all, random)
  const runs = (all as Run[]).filter((m, i) => s.at[s.turn][m.runner] >= 0 || (all as Run[]).findIndex((x) => s.at[s.turn][x.runner] < 0) === i)
  if (runs.length === 1) return runs[0]
  const marks = runs.map((m) => judge(after(s, m.runner), s.turn, care) + (random() - 0.5) * blur)
  if (tries) {
    const sums = runs.map(() => 0)
    let done = 0
    for (; done < tries && !until(); done++) runs.forEach((m, i) => {
      // The same dice for every choice, so that only the choice makes the difference.
      sums[i] += playout(ludo.apply({ ...s, luck: mix(seed, done) }, m), s.turn, 8 * s.at.length)
    })
    if (done) runs.forEach((_, i) => { marks[i] = marks[i] * 0.3 + sums[i] / done })
  }
  return runs[marks.indexOf(Math.max(...marks))]
}
