import assert from 'node:assert/strict'
import test from 'node:test'
import { mancala, position } from '../src/sim/mancala/index.ts'
import { checkLessons, play, randomGames } from '../src/sim/four/testkit.ts'

const counts = (s: { pits: number[][] }) => s.pits.map((p) => p.length)
const go = (before: number[], pit: number, turn: 0 | 1 = 0) => mancala.apply(position(before, turn), { pit })

test('the first sowing, and an extra turn from the third pit', () => {
  const s = mancala.apply(mancala.start(0, 2), { pit: 2 })
  assert.deepEqual(counts(s), [4, 4, 0, 5, 5, 5, 1, 4, 4, 4, 4, 4, 4, 0])
  assert.equal(s.turn, 0)
  assert.equal(mancala.apply(mancala.start(0, 2), { pit: 0 }).turn, 1)
})
test('sowing skips the goal of the other side', () => {
  const s = go([1, 1, 0, 0, 0, 9, 0, 1, 1, 1, 1, 1, 1, 0], 5)
  assert.deepEqual(counts(s), [2, 2, 0, 0, 0, 0, 1, 2, 2, 2, 2, 2, 2, 0])
  const t = go([1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 9, 0], 12, 1)
  assert.deepEqual(counts(t), [2, 2, 2, 2, 2, 2, 0, 2, 2, 0, 0, 0, 0, 1])
})
test('a capture takes the last stone and the stones across', () => {
  assert.deepEqual(counts(go([1, 0, 0, 0, 3, 0, 0, 0, 1, 0, 0, 4, 0, 0], 0)), [0, 0, 0, 0, 3, 0, 5, 0, 1, 0, 0, 0, 0, 0])
  const t = go([0, 0, 0, 0, 4, 1, 0, 1, 0, 2, 0, 0, 0, 0], 7, 1)
  assert.deepEqual(counts(t), [0, 0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 5])
})
test('no capture without stones across, in a full pit, or on the other side', () => {
  assert.deepEqual(counts(go([1, 0, 0, 0, 3, 0, 0, 0, 1, 0, 0, 0, 1, 0], 0)).slice(0, 7), [0, 1, 0, 0, 3, 0, 0])
  assert.equal(go([1, 1, 0, 0, 3, 0, 0, 0, 1, 0, 0, 4, 0, 0], 0).pits[6].length, 0)
  assert.equal(go([1, 0, 0, 0, 0, 2, 0, 0, 1, 0, 0, 4, 0, 0], 5).pits[6].length, 1)
})
test('thirteen stones come back to their own pit and capture', () => {
  const s = go([13, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0], 0)
  assert.deepEqual(counts(s), [0, 1, 1, 1, 1, 2, 3, 1, 2, 1, 1, 1, 0, 0])
})
test('the rest goes to its own side, and more stones win', () => {
  const s = go([0, 0, 0, 0, 0, 1, 20, 1, 2, 0, 0, 0, 0, 20], 5)
  assert.deepEqual(counts(s), [0, 0, 0, 0, 0, 0, 21, 0, 0, 0, 0, 0, 0, 23])
  assert.deepEqual(mancala.result(s), { winners: [1], why: 'moreStones', cells: [13] })
  assert.deepEqual(mancala.result(go([0, 0, 0, 0, 0, 1, 2, 1, 2, 0, 0, 0, 0, 0], 5))?.winners, [])
})
test('no stone is lost, and one beat per sown stone', () => {
  const s = mancala.start(0, 2), steps = mancala.steps(s, { pit: 4 })
  assert.equal(play(mancala.pieces(s, null), steps).length, 48)
  assert.deepEqual(steps.map((x) => x.beat), [0, 1, 2, 3])
})
test('warns about a pit that can be taken next', () => {
  // The single stone in pit 7 reaches the empty pit 8, across from pit 4.
  const s = position([1, 0, 0, 0, 3, 0, 0, 1, 0, 0, 0, 4, 0, 0])
  assert.deepEqual(mancala.danger!(s, { pit: 0 }), [4])
  assert.deepEqual(mancala.danger!(s, { pit: 4 }), [])
})
test('lessons', () => checkLessons(mancala))
test('1,000 random games', () => console.log(randomGames(mancala, { longest: 300 })))
