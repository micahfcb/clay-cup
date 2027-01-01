import assert from 'node:assert/strict'
import test from 'node:test'
import { morris as game, position, type MorrisMove, type MorrisState } from '../src/sim/morris/index.ts'
import { checkLessons, randomGames } from '../src/sim/four/testkit.ts'

const mv = (from: number, to: number, take = -1): MorrisMove => ({ from, to, take })
const go = (s: MorrisState, ...list: MorrisMove[]) => list.reduce((t, m) => {
  assert.ok(game.moves(t).some((x) => game.same(x, m)), `legal: ${JSON.stringify(m)}`)
  return game.apply(t, m)
}, s)
const takes = (s: MorrisState, from: number, to: number) => game.moves(s).filter((m) => m.from === from && m.to === to).map((m) => m.take).sort((a, b) => a - b)

test('nine are placed on free points, then they move along the lines', () => {
  let s = game.start(0, 2)
  assert.equal(game.moves(s).length, 24)
  s = go(s, mv(-1, 4))
  assert.equal(game.moves(s).length, 23)
  const t = position([4, 9, 20, 22], [1, 13, 15, 23])
  assert.deepEqual(game.moves(t).filter((m) => m.from === 4).map((m) => m.to).sort(), [3, 5, 7])
  assert.deepEqual(game.moves(t).filter((m) => m.from === 9).map((m) => m.to).sort((a, b) => a - b), [0, 10, 21])
})
test('a mill must take a player that stands in no mill', () => {
  const s = position([0, 1], [3, 4, 5, 19], [5, 5])
  assert.deepEqual(takes(s, -1, 2), [19])
  assert.deepEqual(takes(position([0, 1], [3, 4, 5], [5, 5]), -1, 2), [3, 4, 5])
  const t = go(s, mv(-1, 2, 19))
  assert.equal(t.board[19], -1)
  assert.equal(game.turn(t), 1)
})
test('two mills at once take only one', () => {
  const s = position([0, 1, 14, 23], [5, 16, 18], [3, 3])
  const all = game.moves(s).filter((m) => m.to === 2)
  assert.deepEqual(all.map((m) => m.take), [5, 16, 18])
})
test('a mill can be opened and shut again', () => {
  let s = position([0, 1, 2, 16], [5, 18, 10, 13, 22])
  s = go(s, mv(2, 14), mv(18, 19))
  assert.deepEqual(takes(s, 14, 2), [5, 10, 13, 19, 22])
})
test('moving along a line past its own place is no mill', () => {
  // 1 leaves the line 1-4-7, so 4 and 7 do not count with the old place.
  const s = position([1, 4, 16, 20], [0, 9, 18, 22])
  assert.deepEqual(takes(s, 1, 2), [-1])
})
test('flying with three, not with four, and not while placing', () => {
  const far = (s: MorrisState) => game.moves(s).some((m) => m.from === 0 && m.to === 23)
  assert.ok(far(position([0, 4, 16], [1, 9, 10, 13])))
  assert.ok(!far(position([0, 4, 16, 20], [1, 9, 10, 13])))
  assert.ok(!far(position([0, 4, 16], [1, 9, 10, 13], [1, 0])))
})
test('fewer than three loses, but the bench counts', () => {
  assert.deepEqual(game.result(go(position([0, 1, 14, 16], [5, 9, 18]), mv(14, 2, 5))), { winners: [0], why: 'tooFew', cells: [9, 18] })
  assert.equal(game.result(go(position([0, 1], [5, 9], [3, 3]), mv(-1, 2, 5))), null)
})
test('no move loses', () => {
  const s = position([0, 2, 21, 23], [1, 9, 14, 22], [0, 0])
  assert.deepEqual(game.result(s), { winners: [1], why: 'noMoves', cells: [0, 2, 21, 23] })
})
test('the same position three times is a draw', () => {
  const round = [mv(4, 3), mv(19, 18), mv(3, 4), mv(18, 19)]
  let s = go(position([4, 9, 20, 2], [19, 13, 15, 1]), ...round, ...round)
  assert.equal(game.result(s), null)
  s = go(s, round[0])
  assert.deepEqual(game.result(s), { winners: [], why: 'repetition' })
})
test('100 plies without a mill are a draw', () => {
  const s = { ...position([4, 9, 20, 2], [19, 13, 15, 1]), quiet: 99 }
  assert.deepEqual(game.result(go(s, mv(4, 3))), { winners: [], why: 'tooLong' })
})
test('the picture of a mill: move, line, capture', () => {
  const s = position([0, 1, 14, 16], [5, 9, 18, 22])
  assert.deepEqual(game.steps(s, mv(14, 2, 5)), [
    { beat: 0, do: 'move', id: 2, to: 2, how: 'slide' }, { beat: 1, do: 'line', cells: [0, 1, 2] }, { beat: 2, do: 'capture', id: 9, by: 2 },
  ])
})
test('lessons', () => checkLessons(game))
test('1,000 random games', () => console.log(randomGames(game, { longest: 1500 })))
