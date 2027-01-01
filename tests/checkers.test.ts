import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkers as game, position, type Move, type State } from '../src/sim/checkers/index.ts'
import { play } from '../src/match/index.ts'
import { pick, rng } from '../src/sim/rng.ts'

const at = (row: number, col: number) => row * 8 + col
const go = (s: State, ...path: number[]): State => {
  const m = game.moves(s).find((x) => game.same(x, { path, take: [] }))
  assert.ok(m, `${path} is legal`)
  return game.apply(s, m)
}
const byId = (s: State) => game.pieces(s, null)

test('start: 12 discs each on dark squares, seat 0 near and first', () => {
  const s = game.start(1, 2), all = byId(s)
  assert.equal(game.turn(s), 0)
  for (const seat of [0, 1]) assert.equal(all.filter((p) => p.seat === seat && p.kind === 'man').length, 12)
  assert.ok(all.every((p) => ((p.cell >> 3) + (p.cell & 7)) % 2 === 1))
  assert.ok(all.some((p) => p.cell === at(7, 0) && p.seat === 0), 'dark square at the lower left')
  assert.equal(new Set(all.map((p) => p.id)).size, 24)
})

test('move counts from the start match the known numbers', () => {
  const count = (s: State, depth: number): number => {
    const moves = game.moves(s)
    return depth === 1 ? moves.length : moves.reduce((n, m) => n + count(game.apply(s, m), depth - 1), 0)
  }
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((d) => count(game.start(1, 2), d)), [7, 49, 302, 1469, 7361, 36768, 179740])
})

test('a capture is forced, and men do not jump backwards', () => {
  const s = position(0, [[at(5, 2), at(5, 6)], [at(4, 3), at(6, 5), at(0, 1)]])
  assert.deepEqual(game.moves(s), [{ path: [at(5, 2), at(3, 4)], take: [at(4, 3)] }])
  assert.deepEqual(game.explain(s, at(5, 6)).now, [{ rule: 'mustJump', cells: [at(5, 2)] }])
  assert.deepEqual(game.explain(s, at(5, 6)).moves, [{ path: [at(5, 6), at(4, 5)], faint: true }, { path: [at(5, 6), at(4, 7)], faint: true }], 'how it would go')
  assert.deepEqual(game.explain(game.start(1, 2), at(7, 0)).moves, [{ path: [at(7, 0), at(6, 1)], faint: true }])
  const back = position(0, [[], [at(6, 5), at(0, 1)]], [[at(5, 6)], []])
  assert.deepEqual(game.moves(back).map((m) => m.take), [[at(6, 5)]], 'a king does')
})

test('a chain must be finished, and branches are separate moves', () => {
  const s = position(0, [[at(7, 2)], [at(6, 3), at(4, 3), at(4, 5), at(2, 5), at(0, 1)]])
  const ways = game.moves(s).map((m) => m.path.join()).sort()
  assert.deepEqual(ways, [
    [at(7, 2), at(5, 4), at(3, 2)].join(),
    [at(7, 2), at(5, 4), at(3, 6), at(1, 4)].join(),
  ].sort())
})

test('a king can jump in a circle back to its own square', () => {
  const s = position(0, [[], [at(4, 3), at(2, 3), at(2, 5), at(4, 5), at(0, 1)]], [[at(5, 4)], []])
  const round = game.moves(s).filter((m) => m.take.length === 4)
  assert.equal(round.length, 2)
  assert.ok(round.every((m) => m.path[4] === at(5, 4)))
  assert.equal(byId(game.apply(s, round[0])).filter((p) => p.seat === 1).length, 1)
})

test('crowning ends the move', () => {
  // As a king it could go on over (1, 4).
  const s = position(0, [[at(2, 1)], [at(1, 2), at(1, 4), at(4, 7)]])
  const [m, ...others] = game.moves(s)
  assert.equal(others.length, 0)
  assert.deepEqual(m.path, [at(2, 1), at(0, 3)])
  assert.deepEqual(game.steps(s, m).map((x) => x.do), ['move', 'capture', 'become'])
  assert.equal(byId(game.apply(s, m)).find((p) => p.cell === at(0, 3))?.kind, 'king')
})

test('no moves or no pieces loses', () => {
  const stuck = position(0, [[at(5, 0)], [at(4, 1), at(3, 2)]])
  assert.deepEqual(game.result(stuck), { winners: [1], why: 'noMoves', cells: [at(5, 0)] })
  assert.equal(game.result(position(1, [[at(5, 0)], []]))?.why, 'noPieces')
})

test('draw by the same position three times, and by 80 quiet plies', () => {
  const start = position(0, [[], []], [[at(7, 0)], [at(0, 7)]])
  let s = start
  const lap = (x: State) => go(go(go(go(x, at(7, 0), at(6, 1)), at(0, 7), at(1, 6)), at(6, 1), at(7, 0)), at(1, 6), at(0, 7))
  s = lap(s)
  assert.equal(game.result(s), null)
  s = lap(s)
  assert.equal(game.result(s)?.why, 'repetition')
  assert.equal(game.result({ ...start, quiet: 79 }), null)
  assert.equal(game.result({ ...start, quiet: 80 })?.why, 'quiet')
  const man = position(0, [[at(5, 0)], []], [[], [at(0, 7)]])
  assert.equal(go({ ...man, quiet: 50 }, at(5, 0), at(4, 1)).quiet, 0)
  assert.equal(game.apply({ ...start, quiet: 50 }, { path: [at(7, 0), at(6, 1)], take: [] }).quiet, 51)
})

test('1,000 random games end, keep their ids, and the steps lead to the next board', () => {
  const ends = new Set<string>()
  for (let seed = 0; seed < 1000; seed++) {
    const random = rng(seed)
    let s = game.start(seed, 2), plies = 0
    for (; !game.result(s); plies++) {
      assert.ok(plies < 2000)
      const m = pick(game.moves(s), random), next = game.apply(s, m)
      const sorted = play(byId(s), game.steps(s, m)).sort((a, b) => a.id - b.id)
      assert.deepEqual(sorted, byId(next))
      s = next
    }
    assert.equal(game.moves(s).length, 0)
    ends.add(game.result(s)!.why)
    if (seed % 100 === 0) assert.deepEqual(JSON.parse(JSON.stringify(s)), s, 'plain JSON')
  }
  assert.ok(ends.has('noMoves') || ends.has('noPieces'))
})

test('the value is the same seen from both sides', () => {
  const random = rng(5)
  let s = game.start(1, 2)
  for (let i = 0; i < 60 && !game.result(s); i++) {
    assert.equal(game.value(s, 0) + game.value(s, 1), 0)
    s = game.apply(s, pick(game.moves(s), random))
  }
})

test('every lesson shows legal moves and can be solved', () => {
  assert.ok(game.lessons.length >= 4 && game.lessons.length <= 6)
  for (const lesson of game.lessons) {
    for (const { start, show, good } of lesson.tasks) {
      const moves = game.moves(start)
      assert.equal(game.turn(start), 0)
      assert.ok(moves.length > 0, lesson.id)
      assert.ok(byId(start).every((p) => ((p.cell >> 3) + (p.cell & 7)) % 2 === 1))
      if (show) {
        const legal = moves.find((m) => game.same(m, show)) as Move
        assert.deepEqual(legal, show, lesson.id)
        assert.ok(!good || good(start, legal))
      }
      assert.ok(moves.some((m) => !good || good(start, m)), lesson.id)
    }
    if (lesson.match) assert.equal(game.result(lesson.match), null)
  }
  assert.ok(game.lessons.at(-1)?.match)
})
