import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLUBS } from '../src/clubs.ts'
import type { GameId } from '../src/contract.ts'
import { clean, keep, LOOKS, NO_CUP, pick, result, seats, start, stop, total, unlocked, wear, type Cup } from '../src/match/cup.ts'
import { createMatch, type SavedMatch } from '../src/match/index.ts'
import { checkers } from '../src/sim/checkers/index.ts'

const ALL: GameId[] = ['checkers', 'chess', 'four', 'mancala', 'ludo', 'tictactoe', 'dominoes', 'reversi', 'morris']
const SHORT: GameId[] = ['tictactoe', 'four', 'mancala', 'reversi']
const win = { winners: [0 as const], why: 'x' }, loss = { winners: [1 as const], why: 'x' }, draw = { winners: [], why: 'x' }
const fresh = (seed = 1, games = ALL) => start(NO_CUP, 'arsenal', 2, games, seed)
const choose = (cup: Cup) => pick(cup, cup.run!.offer[0])
const fullRun = (cup: Cup, seed: number, club = 'arsenal', level: 1 | 2 | 3 | 4 = 2) => {
  let c = start(cup, club, level, ALL, seed), news
  for (let i = 0; i < 3; i++) ({ cup: c, news } = result(choose(c), win, ALL))
  return { cup: c, news }
}

test('a run has three different rivals, and the same seed gives the same run', () => {
  for (let seed = 0; seed < 300; seed++) for (const { id } of CLUBS.slice(0, 3)) {
    const { run } = start(NO_CUP, id, 1, ALL, seed)
    assert.equal(new Set([id, ...run!.rivals]).size, 4)
  }
  assert.deepEqual(fresh(5), fresh(5))
  const opened = new Set(Array.from({ length: 300 }, (_, i) => fresh(i).run!.rivals[0]))
  assert.equal(opened.size, CLUBS.length - 1)
})

test('offers: two games, a short one in round 1, none that was won, and a fresh pair each time', () => {
  const seen = new Set<GameId>()
  for (let seed = 0; seed < 300; seed++) {
    let cup = fresh(seed)
    for (let i = 0; cup.run; i++) {
      const { offer, round, won } = cup.run
      offer.forEach((g) => seen.add(g))
      assert.equal(new Set(offer).size, 2)
      assert.ok(!offer.some((g) => won.includes(g)))
      if (round === 0) assert.ok(offer.some((g) => SHORT.includes(g)))
      const next = result(choose(cup), i % 2 ? win : i % 4 ? draw : loss, ALL).cup
      if (next.run) assert.notDeepEqual([...next.run.offer].sort(), [...offer].sort())
      cup = next
    }
  }
  assert.equal(seen.size, ALL.length)
})

test('with few games the rules step back, and a run can still be finished', () => {
  for (const games of [['checkers'], ['checkers', 'chess'], ['four', 'checkers', 'chess']] as GameId[][]) {
    let cup = fresh(3, games)
    for (let i = 0; i < 12 && cup.run; i++) {
      assert.ok(cup.run.offer.length >= 1 && cup.run.offer.every((g) => games.includes(g)))
      cup = result(choose(cup), i % 2 ? win : loss, games).cup
    }
    assert.equal(total(cup), 1)
  }
})

test('a win goes on, a loss, a draw, a tie or giving up is the same round again', () => {
  let cup = choose(fresh())
  const game = cup.run!.match!.game
  let r = result(cup, win, ALL)
  assert.deepEqual([r.news, r.cup.run!.round, r.cup.run!.won, r.cup.run!.match], [{ to: 'next', round: 1 }, 1, [game], null])
  for (const end of [loss, draw, { winners: [0 as const, 1 as const], why: 'tie' }, null]) {
    r = result(choose(r.cup), end, ALL)
    assert.deepEqual([r.news, r.cup.run!.round, r.cup.run!.won], [{ to: 'again' }, 1, [game]])
  }
  cup = r.cup
  assert.deepEqual(result(cup, win, ALL), { cup, news: null }, 'without an open match nothing is won')
  assert.equal(pick(cup, game), cup, 'only what is offered')
  const open = choose(cup)
  assert.equal(pick(open, open.run!.offer[1]), open, 'not while a match is open')
  assert.equal(stop(open).run, null)
})

test('the final brings a cup for the club, and looks open in order', () => {
  let cup: Cup = NO_CUP
  for (let i = 0; i < LOOKS.length + 2; i++) {
    const r = fullRun(cup, i, i % 2 ? 'milan' : 'arsenal', i === 2 ? 4 : 2)
    assert.deepEqual(r.news, { to: 'cup', club: i % 2 ? 'milan' : 'arsenal', level: i === 2 ? 4 : 2, look: LOOKS[i] ?? null })
    cup = r.cup
    assert.equal(cup.run, null)
  }
  assert.deepEqual(cup.cups, { arsenal: { count: 5, level: 4 }, milan: { count: 5, level: 2 } })
  assert.deepEqual(unlocked(cup), { balls: ['clay', 'sun', 'marble', 'night', 'candy', 'gold'], dances: ['hop', 'wave', 'spin', 'tower'] })
  assert.equal(wear(NO_CUP, { ball: 'gold' }), NO_CUP)
  assert.equal(wear(cup, { ball: 'gold' }).ball, 'gold')
  assert.equal(wear(cup, { dance: 'spin' }).dance, 'spin')
})

test('an open cup match is kept, goes on after closing, and ends the round', () => {
  let cup = pick(start(NO_CUP, 'arsenal', 2, ['checkers', 'four'], 1), 'checkers')
  const run = cup.run!
  const open = () => createMatch({ game: checkers, seats: seats(run), saved: cup.run!.match!.saved, save: (d) => { cup = keep(cup, d) } })
  const first = open()
  first.tap(first.view.from[0]); first.tap(first.view.to[0].cell)
  first.stop()
  cup = clean(JSON.parse(JSON.stringify(cup)), ALL)
  assert.equal(cup.run!.match!.saved!.moves.length, 1)
  const second = open()
  assert.deepEqual(second.view.pieces, first.view.pieces)
  assert.deepEqual(second.view.seats.map((s) => [s.player, s.club]), [['person', 'arsenal'], [2, run.rivals[0]]])
  second.stop()
  assert.equal(keep(cup, { game: 'four' } as SavedMatch), cup, 'a match of another game is not taken')
  assert.equal(result(cup, win, ALL).cup.run!.round, 1)
})

test('clean: good data stays, broken data is repaired, and nothing throws', () => {
  const good = wear(start(fullRun(fullRun(NO_CUP, 1).cup, 2).cup, 'inter', 3, ALL, 9), { ball: 'sun' })
  assert.deepEqual(clean(JSON.parse(JSON.stringify(good)), ALL), good)
  for (const raw of [null, undefined, 3, 'x', [], {}, { run: 5, cups: [] }, { run: { club: 'nobody' } }]) assert.deepEqual(clean(raw, ALL), NO_CUP)
  const run = good.run!
  const gone = clean({ ...good, run: { ...run, offer: ['golf', 'four'], round: 1, won: ['ludo', 'ludo', 'golf'] } }, ALL).run!
  assert.deepEqual([gone.round, gone.won, gone.offer.length], [1, ['ludo'], 2])
  assert.equal(new Set(clean({ run: { ...run, rivals: ['inter', 'inter'] } }, ALL).run!.rivals).size, 3)
  assert.equal(clean({ run: { ...run, match: { game: 'four', saved: { v: 1, game: 'chess' } } } }, ALL).run!.match!.saved, null)
  assert.deepEqual(clean({ ball: 'gold', dance: 'tower', cups: { arsenal: { count: -2 }, nobody: { count: 3 }, milan: null, inter: { count: 1, level: 9 } } }, ALL),
    { ...NO_CUP, cups: { inter: { count: 1, level: 1 } } })
})
