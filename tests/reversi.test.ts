import assert from 'node:assert/strict'
import test from 'node:test'
import { picture, reversi as game, type ReversiState } from '../src/sim/reversi/index.ts'
import { checkLessons, randomGames } from '../src/sim/four/testkit.ts'

const E = '........'
const look = (s: ReversiState) => Array.from({ length: 8 }, (_, r) => s.board.slice(r * 8, r * 8 + 8).map((o) => '.ox'[o + 1]).join(''))
test('four first moves, and each turns one shirt', () => {
  const s = game.start(0, 2)
  assert.deepEqual(game.moves(s).map((m) => m.cell).sort((a, b) => a - b), [19, 26, 37, 44])
  assert.deepEqual(look(game.apply(s, { cell: 19 })), [E, E, '...o....', '...oo...', '...ox...', E, E, E])
})
test('the number of positions matches the known counts', () => {
  const walk = (s: ReversiState, depth: number): number => (depth === 0 || game.result(s) ? 1 : game.moves(s).reduce((n, m) => n + walk(game.apply(s, m), depth - 1), 0))
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((d) => walk(game.start(0, 2), d)), [4, 12, 56, 244, 1396, 8200, 55092])
})
test('turns in all directions, but only closed lines', () => {
  const s = picture(['o..o..o.', '.x.x.x..', '..xxx...', 'oxx.xxxo', '..xxx...', '.x.x.x..', 'o..o..x.', E])
  const t = game.apply(s, { cell: 27 })
  assert.deepEqual(look(t), ['o..o..o.', '.o.o.o..', '..ooo...', 'oooooooo', '..oox...', '.o.o.x..', 'o..o..x.', E])
})
test('a forced pass is the only move', () => {
  const s = picture(['oxxxxxx.', E, E, E, E, E, E, E], 1)
  assert.deepEqual(game.moves(s), [{ cell: -1 }])
  assert.deepEqual(game.steps(s, { cell: -1 }), [{ beat: 0, do: 'pass', seat: 1 }])
  const t = game.apply(s, { cell: -1 })
  assert.equal(game.turn(t), 0)
  assert.deepEqual(game.result(game.apply(t, { cell: 7 })), { winners: [0], why: 'moreShirts' })
})
test('the end: most shirts, or a draw', () => {
  assert.deepEqual(game.result(picture(['oooo....', E, E, E, E, E, E, 'xxxx....'])), { winners: [], why: 'sameShirts' })
  assert.deepEqual(game.result(picture(['oooo....', E, E, E, E, E, E, 'xxxxx...']))?.winners, [1])
})
test('warns when a corner is given away', () => {
  const s = picture([E, E, '..xo....', '...x....', '...o....', E, E, E])
  assert.ok(game.moves(s).every((m) => !game.danger!(s, m).length))
  // On 9, in line with a shirt of seat 1, the corner is open.
  const t = picture([E, E, '..x.....', '...o....', E, E, E, E])
  assert.deepEqual(game.moves(t), [{ cell: 9 }])
  assert.deepEqual(game.danger!(picture([E, E, '..x.....', '...o....', '....x...', E, E, E]), { cell: 9 }), [0])
})
test('lessons', () => checkLessons(game))
test('1,000 random games', () => console.log(randomGames(game, { longest: 80 })))
