import assert from 'node:assert/strict'
import test from 'node:test'
import type { Level, Seat } from '../src/contract.ts'
import { GOAL, ludo as game, position, type LudoMove, type LudoState } from '../src/sim/ludo/index.ts'
import { checkLessons, random, randomGames } from '../src/sim/four/testkit.ts'

const B = -1
const runners = (s: LudoState) => game.moves(s).map((m) => (m.do === 'run' ? m.runner : 'roll'))
const run = (runner: number): LudoMove => ({ do: 'run', runner })
/** A seed for the generator that rolls these numbers. */
function luck(...want: number[]): number {
  for (let l = 0; ; l++) {
    let s = position([[0, 0, 0, 0], [0, 0, 0, 0]], 0, l)
    if (want.every((n) => { s = game.apply({ ...s, dice: 0, rolls: 0 }, { do: 'roll' }); return s.face === n })) return l
  }
}
test('only a six brings a runner in', () => {
  assert.deepEqual(runners(position([[B, B, 4, 4], [B, B, B, B]], 6)), [0, 1, 2])
  assert.deepEqual(runners(position([[B, B, 4, 9], [B, B, B, B]], 5)), [2, 3])
})
test('a roll that nobody can use ends the turn', () => {
  const s = position([[B, B, B, B], [B, B, B, B]], 0, luck(3)), t = game.apply(s, { do: 'roll' })
  assert.deepEqual([t.turn, t.dice, t.face], [1, 0, 3])
  assert.ok(game.steps(s, { do: 'roll' }).some((x) => x.do === 'pass'))
})
test('a six rolls again, at most three rolls in a row', () => {
  let s = position([[0, 2, 4, 6], [B, B, B, B]], 0, luck(6, 6, 6))
  for (const turn of [0, 0, 1]) {
    s = game.apply(s, { do: 'roll' })
    assert.equal(s.face, 6)
    s = game.apply(s, run(0))
    assert.equal(s.turn, turn)
    assert.deepEqual(game.moves(s), [{ do: 'roll' }])
  }
})
test('a six that nobody can use still rolls again', () => {
  const s = game.apply(position([[GOAL, GOAL, GOAL, 53], [B, B, B, B]], 0, luck(6)), { do: 'roll' })
  assert.deepEqual([s.turn, s.dice, s.rolls], [0, 0, 1])
})
test('landing on others sends them back, all of them', () => {
  const s = position([[10, 30, B, B], [40, 40, B, B]], 4), t = game.apply(s, run(0))
  assert.deepEqual(t.at, [[14, 30, B, B], [B, B, B, B]])
  const steps = game.steps(s, run(0))
  assert.deepEqual(steps.filter((x) => x.do === 'move').map((x) => x.beat), [0, 1, 2, 3])
  assert.equal(steps.filter((x) => x.do === 'capture').length, 2)
})
test('safe cells and the lane protect', () => {
  // Cell 8 is safe. Seat 1 stands there with 34.
  assert.deepEqual(game.apply(position([[5, B, B, B], [34, B, B, B]], 3), run(0)).at, [[8, B, B, B], [34, B, B, B]])
  // Coming in on an entry where another stands.
  assert.deepEqual(game.apply(position([[B, B, B, B], [26, B, B, B]], 6), run(0)).at[1][0], 26)
})
test('the goal needs the exact roll', () => {
  assert.deepEqual(runners(position([[54, 50, B, B], [B, B, B, B]], 3)), [1])
  assert.deepEqual(runners(position([[54, 50, B, B], [B, B, B, B]], 2)), [0, 1])
  assert.deepEqual(game.result(game.apply(position([[GOAL, GOAL, GOAL, 54], [B, B, B, B]], 2), run(3))), { winners: [0], why: 'allHome', cells: [65] })
})
test('a turn into the own lane, never into the lane of others', () => {
  const s = position([[49, B, B, B], [49, B, B, B]], 4)
  assert.equal(game.path(s, run(0))[1], 62)
  assert.equal(game.path({ ...s, turn: 1 }, run(0))[1], 82)
})
test('two seats sit across from each other', () => {
  const on = (seats: number) => Array.from({ length: seats }, (_, seat) => game.pieces(game.start(1, seats), null).find((p) => p.seat === seat)!.cell)
  assert.deepEqual([on(2), on(3), on(4)], [[100, 120], [100, 110, 120], [100, 110, 120, 130]])
})
test('the dice is fair, and a guess changes only the coming rolls', () => {
  const count = [0, 0, 0, 0, 0, 0]
  let s = position([[0, 0, 0, 0], [0, 0, 0, 0]], 0, 5)
  for (let i = 0; i < 60000; i++) { s = game.apply({ ...s, dice: 0, rolls: 0 }, { do: 'roll' }); count[s.face - 1]++ }
  for (const n of count) assert.ok(Math.abs(n - 10000) < 400, String(count))
  const g = game.guess!(s, 0, 77)
  assert.notEqual(g.luck, s.luck)
  assert.deepEqual({ ...g, luck: 0 }, { ...s, luck: 0 })
})
test('the computer does not know the coming rolls', () => {
  const rnd = random(3)
  let s = game.start(3, 4)
  for (let i = 0; i < 300 && !game.result(s); i++) {
    for (const level of [1, 2, 3, 4] as Level[]) if (i % 9 === 0) assert.deepEqual(game.think!(s, level, i, () => false), game.think!({ ...s, luck: 123 }, level, i, () => false))
    const all = game.moves(s)
    s = game.apply(s, all[Math.floor(rnd() * all.length)])
  }
})
test('lessons', () => checkLessons(game))
test('1,000 random games for each number of seats', () => {
  for (const seats of [2, 3, 4]) console.log(seats, randomGames(game, { longest: 4000, seats: [seats] }))
})
function duel(a: Level | 'random', b: Level, seats: number, games: number) {
  let won = 0
  for (let g = 0; g < games; g++) {
    const seat = (g % seats) as Seat, rnd = random(g)
    let s = game.start(Math.floor(g / seats), seats)
    while (!game.result(s)) {
      const who = s.turn === seat ? a : b, all = game.moves(s)
      s = game.apply(s, who === 'random' ? all[Math.floor(rnd() * all.length)] : game.think!(s, who, Math.floor(rnd() * 2 ** 31), () => false))
    }
    if (game.result(s)!.winners[0] === seat) won++
  }
  return Math.round((won / games) * 100)
}
test('a higher level wins more often', () => {
  const two = duel(3, 1, 2, 400), four = duel(3, 1, 4, 400)
  console.log(`3 - 1: ${two}% with two seats, ${four}% with four`)
  assert.ok(two > 55 && four > 28)
})
test('random taps mostly lose against level 1, and level 2 is stronger at a full table too', () => {
  const taps = duel('random', 1, 2, 3000), full = duel(2, 1, 4, 3000)
  console.log(`random - 1: ${taps}% with two seats, 2 - 1: ${full}% with four`)
  assert.ok(taps <= 38 && full > 27)
})
