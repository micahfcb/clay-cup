import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLUBS } from '../src/clubs.ts'
import { apart, closest, contrast, dress } from '../src/ui/kits.ts'
import { clean } from '../src/ui/memory.ts'
import { LINES } from '../src/ui/lines.ts'
import { score } from '../src/ui/score.ts'
import { start } from '../src/match/cup.ts'
import { GAMES } from '../src/games.ts'
import { GAME_NAMES, line } from '../src/ui/words.ts'
import { loadGame } from '../src/sim/index.ts'
import type { GameId } from '../src/contract.ts'

test('any two clubs can be told apart', () => {
  let least = { d: 9, who: '' }
  for (const a of CLUBS) for (const b of CLUBS) {
    const [x, y] = dress([a.id, b.id])
    const d = apart(a[x.away ? 'away' : 'home'], b[y.away ? 'away' : 'home'])
    if (d < least.d) least = { d, who: `${a.id} ${b.id}` }
  }
  assert.ok(least.d > 0.18, `${least.who}: ${least.d}`)
})
test('the first side always wears its home kit', () => { for (const a of CLUBS) for (const b of CLUBS) assert.equal(dress([a.id, b.id])[0].away, false) })
test('a damaged memory becomes a usable one', () => {
  const m = clean({ settings: { music: 'x', voice: false }, last: { checkers: { mode: 'computer', level: 9, clubs: ['nobody', 'inter'] } }, saved: 3, learned: null })
  assert.equal(m.settings.music, true); assert.equal(m.settings.voice, false)
  assert.deepEqual(m.last.checkers, { level: 1, teams: [{ club: 'barcelona', person: true }, { club: 'inter', person: false }] })
  assert.deepEqual(m.saved, {}); assert.deepEqual(m.learned, {})
})
test('the memory of the first release still works', () => {
  const m = clean({ last: { checkers: { mode: 'two', level: 3, clubs: ['milan', 'inter'] } }, learned: { checkers: 3 } })
  assert.deepEqual(m.last.checkers, { level: 3, teams: [{ club: 'milan', person: true }, { club: 'inter', person: true }] })
  assert.deepEqual(m.learned.checkers, [0, 1, 2])
  assert.deepEqual(clean(m), m)
})
test('every key of a lesson has words, and a line has at most four', async () => {
  for (const id of Object.keys(GAME_NAMES) as GameId[]) {
    const game = await loadGame(id)
    for (const l of game.lessons) for (const k of [l.title, l.say]) assert.notEqual(line(id, k), k, `${id}: ${k}`)
    const s = game.start(1, game.seats[0]), e = game.explain(s, null)
    for (const k of [e.name, e.rule, ...(e.now ?? []).map((n) => n.rule)]) assert.notEqual(line(id, k), k, `${id}: ${k}`)
    for (const [k, [text, voice]] of Object.entries(LINES[id]!)) { assert.ok(text.split(' ').length <= 4, `${id} ${k}: ${text}`); assert.ok(voice.length > 3) }
  }
})

test('two sides are always one light and one dark', () => {
  for (const a of CLUBS) for (const b of CLUBS) { const [x, y] = dress([a.id, b.id]).map((s) => { const c = CLUBS.find((k) => k.id === s.club)!; return s.away ? c.away : c.home }); assert.ok(contrast(x, y) > 0.21, `${a.id} and ${b.id}`) }
})

test('the plates count what the board shows', async () => {
  const at = async (id: GameId, lesson?: object) => { const game = await loadGame(id), s = game.start(1, game.seats[0]); return { game: id, pieces: game.pieces(s, 0), seats: Array.from({ length: game.seats[0] }, () => ({})) as any, lesson } }
  for (const id of ['checkers', 'chess', 'morris'] as GameId[]) { const v = await at(id); assert.equal(score(v, 0)!.n, 0, id); v.pieces.splice(v.pieces.findIndex((p) => p.seat === 1), 1); assert.deepEqual([score(v, 0)!.n, score(v, 1)!.n], [1, 0], id) }
  assert.equal(score(await at('reversi'), 0)!.n, 2); assert.equal(score(await at('dominoes'), 1)!.n, 7); assert.equal(score(await at('mancala'), 0)!.n, 0); assert.equal(score(await at('ludo'), 1)!.of, 4)
  // The match of a lesson starts with few pieces, and nobody took the others.
  assert.equal(score(await at('chess', {}), 0), null)
})
test('a cup run survives the memory, and a damaged one does no harm', () => {
  const cup = start(clean({}).cup, 'liverpool', 2, GAMES, 7), m = clean(JSON.parse(JSON.stringify({ cup, inCup: true })))
  assert.deepEqual(m.cup, cup); assert.equal(m.inCup, true); assert.equal(clean({ cup: { run: 5, cups: 'x' } }).cup.run, null)
})

test('three or four teams can be told apart', () => {
  const ids = CLUBS.map((c) => c.id), pick = (n: number, from = 0): string[][] => (n ? ids.slice(from).flatMap((id, i) => pick(n - 1, from + i + 1).map((rest) => [id, ...rest])) : [[]])
  for (const [n, most, least] of [[3, 1, 0.085], [4, 14, 0.07]]) {
    const all = pick(n).map((l) => ({ who: l.join(' '), gap: closest(dress(l)) })), close = all.filter((x) => x.gap < 0.1), list = close.map((x) => `${x.who} ${x.gap.toFixed(3)}`).join(', ')
    assert.ok(close.length <= most, `${close.length} of ${all.length}: ${list}`); assert.ok(all.every((x) => x.gap >= least), list)
  }
  // One club twice wears both kits, also among four.
  for (const id of ids) for (const other of ids) if (id !== other) { const s = dress([id, other, id, other]); assert.notEqual(s[0].away, s[2].away); assert.notEqual(s[1].away, s[3].away) }
})
