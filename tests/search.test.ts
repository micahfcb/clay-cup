import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Level } from '../src/contract.ts'
import { checkers as game, position } from '../src/sim/checkers/index.ts'
import { pick, rng } from '../src/sim/rng.ts'
import { best, choose, danger } from '../src/sim/search.ts'

const at = (row: number, col: number) => row * 8 + col
const never = () => false

test('every level plays only legal moves, and the same seed gives the same move', () => {
  for (let seed = 0; seed < 12; seed++) {
    const random = rng(seed)
    let s = game.start(seed, 2)
    for (let ply = 0; ply < 120 && !game.result(s); ply++) {
      const level = (1 + (ply + seed) % 4) as Level
      const m = choose(game, s, level, seed + ply, never, 1500)
      assert.ok(game.moves(s).some((x) => game.same(x, m)))
      if (ply % 10 === 0) assert.deepEqual(choose(game, s, level, seed + ply, never, 1500), m)
      s = game.apply(s, random() < 0.2 ? pick(game.moves(s), random) : m)
    }
  }
})

test('a time limit that is already over still gives a legal move', () => {
  const s = game.start(1, 2)
  for (const level of [1, 2, 3, 4] as Level[]) assert.ok(game.moves(s).some((m) => game.same(m, choose(game, s, level, 1, () => true))))
})

test('level 4 gives one man to win two', () => {
  const s = position(0, [[at(5, 2), at(6, 5), at(7, 6)], [at(3, 2), at(2, 5), at(0, 7)]])
  const m = choose(game, s, 4, 3, never, 50_000)
  let t = game.apply(s, m)
  // Play the best line on, and count.
  for (let i = 0; i < 7 && !game.result(t); i++) t = game.apply(t, choose(game, t, 4, 3, never, 50_000))
  const left = (seat: number) => game.pieces(t, null).filter((p) => p.seat === seat).length
  assert.ok(left(0) >= left(1))
})

test('danger shows a piece that is given away, and not a fair exchange', () => {
  // Stepping to (4, 3) gives a man for nothing.
  const gift = position(0, [[at(5, 2), at(7, 0)], [at(3, 4), at(0, 1)]])
  const step = game.moves(gift).find((m) => m.path[1] === at(4, 3))!
  assert.deepEqual(danger(game, gift, step, 0), [at(4, 3)])
  // With a man behind that takes back, it is a fair exchange.
  const fair = position(0, [[at(5, 2), at(6, 1), at(7, 0)], [at(3, 4), at(0, 1)]])
  const same = game.moves(fair).find((m) => m.path[1] === at(4, 3))!
  assert.deepEqual(danger(game, fair, same, 0), [])
})

test('hints give a reason', () => {
  const why = (s: ReturnType<typeof position>) => best(game, s, 1, never, 5000).why
  assert.equal(why(position(0, [[at(5, 2)], [at(4, 3)]])), 'wins')
  assert.equal(why(position(0, [[at(5, 2)], [at(4, 3), at(0, 1)]])), 'takes')
  assert.equal(why(position(0, [[at(6, 1)], [at(5, 2), at(3, 4), at(0, 1)]])), 'twoJumps')
  assert.equal(why(position(0, [[at(1, 2)], [at(4, 7), at(5, 6)]])), 'crown')
})
