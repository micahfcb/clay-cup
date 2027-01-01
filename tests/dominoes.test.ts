import assert from 'node:assert/strict'
import test from 'node:test'
import type { Level, Seat } from '../src/contract.ts'
import { dominoes as game, held, position, tileOf, type DominoState } from '../src/sim/dominoes/index.ts'
import { checkLessons, play, random, randomGames, sorted } from '../src/sim/four/testkit.ts'

const kinds = (s: DominoState, from: number, to: number) => game.pieces(s, 0).filter((p) => p.cell >= from && p.cell < to).sort((a, b) => a.cell - b.cell).map((p) => p.kind)
test('7 tiles for two, 5 for three and four, 28 in all', () => {
  for (const [seats, size] of [[2, 7], [3, 5], [4, 5]]) {
    const s = game.start(5, seats)
    assert.deepEqual(s.hands.map((h) => h.length), Array(seats).fill(size))
    assert.equal(game.pieces(s, null).length, 28)
    assert.equal(new Set(s.deck).size, 28)
  }
})
test('the highest double opens', () => {
  for (let seed = 0; seed < 50; seed++) {
    const s = game.start(seed, 3), [m, ...rest] = game.moves(s)
    assert.equal(rest.length, 0)
    assert.ok(m.do === 'play' && held(s, s.turn).includes(m.id))
    const t = tileOf(s, m.id), doubles = s.hands.flat().map((id) => tileOf(s, id)).filter((x) => x[0] === x[1])
    if (doubles.length) assert.equal(t[0] * 2, Math.max(...doubles.map((d) => d[0] + d[1])))
  }
})
test('tiles turn to fit, on both ends', () => {
  const s = position('33', ['35 23', '00'], '11')
  const right = game.apply(s, { do: 'play', id: 0, end: 1 }), left = game.apply(s, { do: 'play', id: 0, end: 0 })
  assert.deepEqual(kinds(right, 100, 157), ['d33', 'd35'])
  assert.deepEqual(kinds(left, 100, 157), ['d53', 'd33'])
  assert.deepEqual(game.path(s, { do: 'play', id: 1, end: 0 }), [201, 127])
})
test('who is stuck draws until a tile fits', () => {
  let s = position('66', ['12 34', '05 16'], '46 02 36')
  assert.deepEqual(game.moves(position('66', ['12 64', '05'], '33')).map((m) => m.do), ['play', 'play'])
  assert.deepEqual(game.moves(s), [{ do: 'draw' }])
  s = game.apply(s, { do: 'draw' })
  assert.equal(game.turn(s), 0)
  assert.ok(game.moves(s).every((m) => m.do === 'play'))
})
test('pass only with an empty pile, and everybody remembers it', () => {
  const s = position('66', ['12 34', '06 15'])
  assert.deepEqual(game.moves(s), [{ do: 'pass' }])
  const t = game.apply(s, { do: 'pass' })
  assert.deepEqual([game.turn(t), t.lacks], [1, [[6], []]])
})
test('the last tile wins, and a blocked round goes to the fewest dots', () => {
  assert.deepEqual(game.result(game.apply(position('66', ['26', '11'], '00'), { do: 'play', id: 0, end: 1 })), { winners: [0], why: 'out' })
  assert.deepEqual(game.result(position('66', ['12 34', '55'])), { winners: [], why: 'sameDots' })
  assert.deepEqual(game.result(position('66', ['12 34', '44'])), { winners: [1], why: 'blocked' })
  assert.deepEqual(game.result(position('66', ['12', '03', '44'])), { winners: [0, 1], why: 'blocked' })
  assert.equal(game.result(position('66', ['12 34', '44'], '55')), null)
})
test('other hands and the pile are hidden', () => {
  const s = game.start(3, 4)
  for (const p of game.pieces(s, 2)) assert.equal(p.hidden === true, p.cell < 260 || p.cell >= 290)
  assert.ok(game.pieces(s, null).every((p) => p.hidden && p.kind === 'back'))
})
test('a guess keeps what is known and does not depend on the hidden tiles', () => {
  for (let g = 0; g < 200; g++) {
    const rnd = random(g)
    let s = game.start(g, 2 + (g % 3))
    for (let i = 0; i < g % 23 && !game.result(s); i++) { const all = game.moves(s); s = game.apply(s, all[Math.floor(rnd() * all.length)]) }
    if (game.result(s)) continue
    const me = game.turn(s), a = game.guess!(s, me, g)
    assert.deepEqual(sorted(game.pieces(a, me)), sorted(game.pieces(s, me)))
    assert.deepEqual(game.moves(a), game.moves(s))
    assert.equal(new Set(a.deck).size, 28)
    const same = JSON.stringify(a) === JSON.stringify(game.guess!(game.guess!(s, me, 99), me, g))
    assert.ok(same, 'the same guess from another hidden world')
    a.hands.forEach((_, seat) => {
      // What a hand has shown is true in the real world as well as in the guess.
      if (seat !== me) for (const w of [s, a]) for (const id of held(w, seat)) assert.ok(!tileOf(w, id).some((n) => s.lacks[seat].includes(n)))
    })
  }
})
test('the computer does not use hidden tiles', () => {
  for (let g = 0; g < 40; g++) {
    let s = game.start(g, 2 + (g % 3))
    for (let i = 0; i < 4; i++) s = game.apply(s, game.moves(s)[0])
    const other = game.guess!(s, game.turn(s), g + 1)
    for (const level of [1, 2, 3, 4] as Level[]) assert.deepEqual(game.think!(s, level, g, () => false), game.think!(other, level, g, () => false))
  }
})
test('the last move opens all hands in the picture', () => {
  const s = position('66', ['26', '11'], '00'), m = game.moves(s)[0]
  const after = play(game.pieces(s, 0), game.steps(s, m))
  assert.equal(after.find((p) => p.cell === 230)?.kind, 'd11')
})
test('for each viewer the steps lead to the next picture, only a drawn tile shows its face later', () => {
  for (let g = 0; g < 60; g++) {
    const rnd = random(g), seats = 2 + (g % 3)
    let s = game.start(g, seats)
    while (!game.result(s)) {
      const all = game.moves(s), m = all[Math.floor(rnd() * all.length)], next = game.apply(s, m)
      for (let v = 0; v < seats; v++) {
        const shown = sorted(play(game.pieces(s, v as Seat), game.steps(s, m))), real = sorted(game.pieces(next, v as Seat))
        const late = m.do === 'draw' && v === s.turn ? s.pile.at(-1) : -1
        assert.deepEqual(shown.filter((p) => p.id !== late), real.filter((p) => p.id !== late))
        if (late !== -1) assert.equal(shown.find((p) => p.id === late)!.cell, real.find((p) => p.id === late)!.cell)
      }
      s = next
    }
  }
})
test('lessons', () => checkLessons(game))
test('1,000 random games for each number of seats', () => {
  for (const seats of [2, 3, 4]) console.log(seats, randomGames(game, { longest: 120, seats: [seats] }))
})

/** Each level against one or more of another. Returns the wins of the first, in percent, ties shared. */
type Who = Level | 'random'
function duel(a: Who, b: Who, seats: number, games: number) {
  let won = 0
  for (let g = 0; g < games; g++) {
    const rnd = random(g + 1000), seat = (g % seats) as Seat
    let s = game.start(Math.floor(g / seats), seats)
    for (;;) {
      const over = game.result(s)
      if (over) { won += over.winners.length ? (over.winners.includes(seat) ? 1 / over.winners.length : 0) : 1 / seats; break }
      const who = s.turn === seat ? a : b, all = game.moves(s)
      s = game.apply(s, who === 'random' ? all[Math.floor(rnd() * all.length)] : game.think!(s, who, Math.floor(rnd() * 2 ** 31), () => false))
    }
  }
  return Math.round((won / games) * 100)
}
test('the levels are in order', () => {
  const show = (a: Who, b: Who, seats = 2, games = 600) => { const r = duel(a, b, seats, games); console.log(`${a} - ${b}, ${seats} seats: ${r}%`); return r }
  show('random', 1, 2, 2000)
  assert.ok(show(2, 1, 2, 2000) > 50)
  assert.ok(show(3, 2, 2, 1000) > 50)
  assert.ok(show(4, 1, 2, 200) > 55)
  assert.ok(show(4, 1, 4, 100) > 25)
})
