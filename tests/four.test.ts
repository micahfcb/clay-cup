import assert from 'node:assert/strict'
import test from 'node:test'
import { four, picture, wins } from '../src/sim/four/index.ts'
import { checkLessons, randomGames } from '../src/sim/four/testkit.ts'

const drop = (...cols: number[]) => cols.reduce((s, col) => four.apply(s, { col }), four.start(0, 2))

test('a ball lands on the lowest free place', () => {
  const s = drop(3, 3)
  assert.equal(s.board[38], 0)
  assert.equal(s.board[31], 1)
  assert.deepEqual(four.path(s, { col: 3 }), [24])
})
test('a full lane is closed', () => {
  assert.ok(!four.moves(drop(0, 0, 0, 0, 0, 0)).some((m) => m.col === 0))
})
test('wins across, up and on both slants', () => {
  assert.deepEqual(four.result(drop(0, 0, 1, 1, 2, 2, 3)), { winners: [0], why: 'fourInLine', cells: [35, 36, 37, 38] })
  assert.deepEqual(four.result(drop(0, 1, 0, 1, 0, 1, 0))?.cells, [14, 21, 28, 35])
  assert.deepEqual(four.result(drop(0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3))?.cells, [17, 23, 29, 35])
  assert.deepEqual(four.result(drop(6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3))?.cells, [17, 25, 33, 41])
  assert.deepEqual(four.result(drop(6, 0, 6, 1, 5, 2, 5, 3))?.winners, [1])
})
test('no line runs around the edge', () => {
  assert.equal(four.result(picture('oo.....', 'xxx.xoo')), null)
})
test('a full board without a line is a draw', () => {
  const rows = ['ooxxoox', 'xxooxxo', 'ooxxoox', 'xxooxxo', 'ooxxoox', 'xxooxxo']
  const s = picture(...rows)
  assert.deepEqual(four.result(s), { winners: [], why: 'boardFull' })
  assert.deepEqual(four.moves(s), [])
})
test('sees the places that win', () => {
  assert.deepEqual(wins(picture('.xxx...', '.ooo...'), 0), [35, 39])
  assert.deepEqual(four.explain(picture('.xxx...', '.ooo...'), null).now?.map((n) => n.rule), ['canWin'])
})
test('lessons', () => checkLessons(four))
test('1,000 random games', () => console.log(randomGames(four, { longest: 42 })))
