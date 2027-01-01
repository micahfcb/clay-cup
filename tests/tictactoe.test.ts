import assert from 'node:assert/strict'
import test from 'node:test'
import type { Level } from '../src/contract.ts'
import { picture, tictactoe as game, type TicState } from '../src/sim/tictactoe/index.ts'
import { checkLessons, random, randomGames } from '../src/sim/four/testkit.ts'

const go = (s: TicState, ...cells: number[]) => cells.reduce((t, cell) => game.apply(t, { cell }), s)
const clear = (s: TicState) => s.board.every((id) => id < 0)

test('three in a line wins the round, and the loser starts the next one', () => {
  const s = go(game.start(0, 2), 0, 3, 1, 4, 2)
  assert.deepEqual(s.wins, [1, 0])
  assert.ok(clear(s))
  assert.equal(game.turn(s), 1)
  const t = go(s, 0, 3, 1, 4, 2)
  assert.deepEqual(t.wins, [1, 1])
  assert.equal(game.turn(t), 0)
})
const DRAW = [0, 1, 2, 4, 3, 5, 7, 6, 8]
test('after a drawn round the other side starts', () => {
  const s = go(game.start(0, 2), ...DRAW)
  assert.deepEqual([s.wins, s.played, game.turn(s)], [[0, 0], 1, 1])
  assert.equal(game.turn(go(s, ...DRAW)), 0)
})
test('three round wins end the match, and the line stays in view', () => {
  let s = game.start(0, 2)
  for (const cells of [[0, 3, 1, 4, 2], [8, 0, 7, 1, 3, 2], [8, 0, 7, 1, 3, 2]]) s = go(s, ...cells)
  assert.deepEqual(game.result(s), { winners: [0], why: 'threeWins', cells: [0, 1, 2] })
  assert.ok(!clear(s))
  assert.deepEqual(game.moves(s), [])
})
test('nine rounds are the most', () => {
  let s = game.start(0, 2)
  for (let i = 0; i < 9; i++) { assert.equal(game.result(s), null); s = go(s, ...DRAW) }
  assert.deepEqual(game.result(s), { winners: [], why: 'sameWins' })
  let t = go(game.start(0, 2), 0, 3, 1, 4, 2)
  for (let i = 0; i < 8; i++) t = go(t, ...DRAW)
  assert.deepEqual(game.result(t), { winners: [0], why: 'moreWins' })
})
test('the board is cleared in the picture, and a point is added', () => {
  const steps = game.steps(go(game.start(0, 2), 0, 3, 1, 4), { cell: 2 })
  assert.equal(steps.filter((x) => x.do === 'capture').length, 5)
  assert.equal(steps.filter((x) => x.do === 'line').length, 1)
})
test('level 4 never loses a round, whatever the other side does', () => {
  for (const seat of [0, 1]) for (let seed = 0; seed < 4; seed++) {
    // Every line of play of the other side, from both sides of the board.
    const walk = (s: TicState) => {
      if (s.played) { assert.equal(s.wins[1 - seat], 0); return }
      if (s.turn === seat) walk(game.apply(s, game.think!(s, 4, seed, () => false)))
      else for (const m of game.moves(s)) walk(game.apply(s, m))
    }
    walk(picture())
  }
})

/** Rounds won, drawn and lost by the first player. */
type Who = Level | 'random' | 'beginner'
function rounds(a: Who, b: Who, matches: number) {
  const out = [0, 0, 0]
  for (let g = 0; g < matches; g++) {
    const rnd = random(g * 31 + 7), swap = g & 1
    let s = game.start(g, 2)
    while (!game.result(s)) {
      const who = (s.turn ^ swap) === 0 ? a : b, all = game.moves(s)
      const any = all[Math.floor(rnd() * all.length)]
      let m = any
      if (typeof who === 'number') m = game.think!(s, who, Math.floor(rnd() * 2 ** 31), () => false)
      else if (who === 'beginner' && rnd() >= 0.35) m = all.find((x) => game.why!(s, x) === 'wins') ?? any
      s = game.apply(s, m)
    }
    out[0] += s.wins[swap]; out[2] += s.wins[1 - swap]; out[1] += s.played - s.wins[0] - s.wins[1]
  }
  const n = out[0] + out[1] + out[2]
  return out.map((x) => Math.round((x / n) * 100))
}
test('the levels are in order', () => {
  const show = (a: Who, b: Who) => { const r = rounds(a, b, 300); console.log(`${a} - ${b}: won ${r[0]}, drawn ${r[1]}, lost ${r[2]} of 100 rounds`); return r }
  assert.ok(show('random', 1)[0] < 35)
  assert.ok(show('beginner', 1)[0] >= 50)
  show('beginner', 2)
  for (const [a, b] of [[2, 1], [3, 2], [4, 3], [4, 1]] as [Level, Level][]) { const r = show(a, b); assert.ok(r[0] > r[2]) }
})
test('warns when the other side could win the round next', () => {
  const s = picture('xx.', '.o.', '..o')
  assert.deepEqual([game.danger!(s, { cell: 5 }), game.danger!(s, { cell: 2 })], [[2], []])
})
test('lessons', () => checkLessons(game))
test('1,000 random matches', () => console.log(randomGames(game, { longest: 81 })))
