import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Level, MatchEvent, MatchView, Player } from '../src/contract.ts'
import { canContinue, createMatch, play, type Clock, type MatchOptions, type SavedMatch, type Thinker } from '../src/match/index.ts'
import { checkers as game, position, type State } from '../src/sim/checkers/index.ts'
import { pick, rng } from '../src/sim/rng.ts'
import { chess } from '../src/sim/chess/index.ts'
import { place } from '../src/sim/chess/rules.ts'
import { four } from '../src/sim/four/index.ts'
import { mancala } from '../src/sim/mancala/index.ts'
import { best, choose, warning } from '../src/sim/search.ts'

const at = (row: number, col: number) => row * 8 + col

/** Time that only moves when the test says so. */
function fakeClock() {
  let now = 0, count = 0
  const jobs = new Map<number, { when: number; run: () => void }>()
  const clock: Clock = {
    now: () => now,
    after(ms, run) { const id = ++count; jobs.set(id, { when: now + ms, run }); return () => { jobs.delete(id) } },
  }
  const pass = async (ms: number) => {
    const end = now + ms
    for (;;) {
      await settle()
      const next = [...jobs].filter(([, j]) => j.when <= end).sort((a, b) => a[1].when - b[1].when || a[0] - b[0])[0]
      if (!next) break
      jobs.delete(next[0]); now = Math.max(now, next[1].when); next[1].run()
    }
    now = end
    await settle()
  }
  return { clock, pass, open: () => jobs.size }
}
const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve() }

/** A thinker that answers when the test wants it. */
function handThinker() {
  const asks: { state: State; level: Level; answer: (m?: unknown) => void; fail: () => void }[] = []
  const thinker: Thinker = {
    warm() {}, stop() {},
    move: (state, level) => new Promise((yes, no) => asks.push({
      state: state as State, level, fail: () => no(new Error('x')),
      answer: (m = choose(game, state as State, level, 1, () => false, 200)) => yes(m),
    })),
    hint: async (state) => ({ move: game.moves(state as State)[0], why: 'good' }),
    warn: async () => null,
  }
  return { thinker, asks }
}
/** Thinks for any game. */
const thinks = (g: any): Thinker => ({
  warm() {}, stop() {},
  move: async (s, level, seed) => choose(g, s as any, level, seed, () => false, 200),
  hint: async (s, seed, _ms, among) => best(g, s as any, seed, () => true, 200, among),
  warn: async (s, m, seed) => warning(g, s as any, m, seed),
})
const quick: Thinker = {
  warm() {}, stop() {},
  move: async (s, level, seed) => choose(game, s as State, level, seed, () => false, 200),
  hint: async (s, seed, _ms, among) => best(game, s as State, seed, () => false, 200, among as any),
  warn: async (s, m, seed) => warning(game, s as State, m as any, seed),
}
const seats = (...players: Player[]) => players.map((player, i) => ({ player, club: i ? 'realmadrid' : 'barcelona', away: false }))
const savedFrom = (start: State, players: Player[], extra: Partial<SavedMatch> = {}): SavedMatch =>
  ({ v: 1, game: 'checkers', seats: seats(...players), seed: 1, start, moves: [], over: false, count: null, ...extra })

function setup(o: Partial<MatchOptions> = {}, listen = true) {
  const time = fakeClock()
  let saved: SavedMatch | null = null
  const match = createMatch({ game, seats: seats('person', 2), seed: 1, clock: time.clock, thinker: quick, save: (d) => { saved = structuredClone(d) }, ...o })
  const events: MatchEvent[] = []
  if (listen) match.on((e) => { events.push(e); if (e.type === 'steps') time.clock.after(400, e.done) })
  return { match, events, ...time, saved: () => saved!, types: () => events.map((e) => e.type) }
}

test('a tap lifts, a second tap moves, and the computer answers after 0.6 to 1.5 s', async () => {
  const { match, events, pass, types } = setup()
  assert.equal(match.view.from.length, 4)
  match.tap(at(5, 2))
  assert.equal(types()[0], 'lift')
  assert.deepEqual(match.view.to.map((t) => t.cell).sort(), [at(4, 1), at(4, 3)])
  assert.notEqual(match.view.held, null)
  match.tap(at(3, 3))
  assert.equal(events.at(-1)?.type, 'refuse')
  match.tap(at(4, 3))
  assert.ok(match.view.busy)
  await pass(400)
  assert.ok(!match.view.busy && match.view.thinking)
  await pass(550)
  assert.ok(match.view.thinking, 'not before 0.6 s')
  await pass(900)
  assert.equal(match.view.turn, 0)
  assert.ok(!match.view.busy)
  assert.equal(events.filter((e) => e.type === 'steps').length, 2)
})

test('tapping the lifted piece puts it back, another own piece changes the choice', () => {
  const { match, types } = setup()
  match.tap(at(5, 2)); match.tap(at(5, 2))
  assert.equal(match.view.held, null)
  assert.ok(types().includes('putBack'))
  match.tap(at(5, 2)); match.tap(at(5, 4))
  assert.deepEqual(match.view.to.map((t) => t.cell).sort(), [at(4, 3), at(4, 5)])
  match.tap(null)
  assert.equal(match.view.held, null)
})

test('dragging: grab, a wrong drop, a right drop, and a touch that becomes a tap', async () => {
  const { match, types, pass } = setup()
  assert.equal(match.grab(at(0, 1)), false)
  assert.equal(match.grab(at(5, 2)), true)
  match.drop(at(2, 2))
  assert.deepEqual(types().filter((t) => t !== 'view'), ['lift', 'refuse', 'putBack'])
  assert.equal(match.view.held, null)
  match.grab(at(5, 2)); match.tap(at(5, 2))
  assert.notEqual(match.view.held, null, 'a touch without a drag keeps the piece lifted')
  match.grab(at(5, 2)); match.drop(null)
  assert.equal(match.view.held, null)
  match.grab(at(5, 2)); match.drop(at(4, 1))
  await pass(400)
  assert.equal(match.view.turn, 1)
})

const branch = position(0, [[at(7, 2)], [at(6, 3), at(4, 3), at(4, 5), at(2, 5), at(0, 1)]])

test('a chain with branches goes stop by stop, and undo leads back from the middle and the end', async () => {
  const { match, events, pass } = setup({ saved: savedFrom(branch, ['person', 2]) })
  const before = match.view.pieces
  match.tap(at(7, 2))
  assert.deepEqual(match.view.to, [{ cell: at(5, 4), capture: true }])
  match.tap(at(5, 4))
  await pass(400)
  assert.equal(match.view.pieces.length, 5, 'the first man is gone')
  assert.deepEqual(match.view.to.map((t) => t.cell).sort(), [at(3, 2), at(3, 6)])
  assert.ok(match.view.canUndo)
  match.tap(null)
  assert.notEqual(match.view.held, null, 'the move has begun')
  match.undo()
  assert.deepEqual(match.view.pieces, before)
  match.tap(at(7, 2)); match.tap(at(5, 4)); await pass(400); match.tap(at(3, 6)); await pass(400)
  assert.equal(match.view.pieces.length, 3, 'the rest finished by itself')
  const shown = events.filter((e) => e.type === 'steps').slice(-2).flatMap((e) => e.steps)
  assert.deepEqual(play(before, shown).map((p) => p.id), match.view.pieces.map((p) => p.id))
  match.undo()
  assert.deepEqual(match.view.pieces, before)
  // The last stop can be tapped at once when only one way leads there.
  match.tap(at(7, 2)); match.tap(at(1, 4)); await pass(400)
  assert.equal(match.view.pieces.length, 3)
})

test('late answers after undo, help, again and stop are dropped', async () => {
  const hand = handThinker()
  const { match, events, pass } = setup({ thinker: hand.thinker })
  const move = async () => { match.tap(at(5, 2)); match.tap(at(4, 3)); await pass(400) }
  await move()
  match.undo()
  hand.asks[0].answer(); await pass(3000)
  assert.equal(match.view.turn, 0)
  assert.ok(!match.view.canUndo)
  await move()
  match.help(true)
  hand.asks[1].answer(); await pass(5000)
  assert.equal(match.view.turn, 1)
  assert.equal(match.view.mode, 'help')
  match.help(false)
  assert.equal(hand.asks.length, 3, 'asked again')
  hand.asks[2].answer(); await pass(2000)
  assert.equal(match.view.turn, 0)
  match.again(); await move()
  match.again()
  hand.asks[3].answer(); await pass(3000)
  assert.equal(match.view.pieces.filter((p) => p.cell === at(5, 2)).length, 1)
  await move()
  const n = events.length
  match.stop(); hand.asks[4].answer(); await pass(5000)
  assert.equal(events.length, n)
})

test('a slow, failing or wrong thinker never holds the match up for more than 2.5 s', async () => {
  for (const how of ['silent', 'fail', 'wrong'] as const) {
    const hand = handThinker()
    const { match, pass } = setup({ thinker: hand.thinker })
    match.tap(at(5, 2)); match.tap(at(4, 3)); await pass(400)
    if (how === 'fail') hand.asks[0].fail()
    if (how === 'wrong') hand.asks[0].answer({ path: [1, 2], take: [] })
    await pass(2050)
    assert.ok(match.view.busy || match.view.turn === 0, how)
  }
})

test('undo during the picture and during the thinking goes back to the own turn', async () => {
  const { match, pass } = setup()
  const before = match.view.pieces
  match.tap(at(5, 2)); match.tap(at(4, 3)); await pass(100)
  match.undo(); await pass(3000)
  assert.deepEqual(match.view.pieces, before)
  match.tap(at(5, 2)); match.tap(at(4, 3)); await pass(5000)
  assert.equal(match.view.turn, 0)
  match.undo()
  assert.deepEqual(match.view.pieces, before, 'both moves are gone')
})

test('two people both agree before a move is taken back', async () => {
  const { match, pass } = setup({ seats: seats('person', 'person') })
  const before = match.view.pieces
  match.tap(at(5, 2)); match.tap(at(4, 3)); await pass(400)
  assert.equal(match.view.viewer, 1)
  match.undo()
  assert.equal(match.view.undoAsk, 1)
  match.tap(at(2, 1))
  assert.equal(match.view.held, null)
  match.agreeUndo(false)
  assert.equal(match.view.undoAsk, null)
  assert.equal(match.view.turn, 1)
  match.undo(); match.agreeUndo(true)
  assert.deepEqual(match.view.pieces, before)
  assert.equal(match.view.turn, 0)
})

test('help explains and never changes the match', async () => {
  const { match, saved, pass } = setup()
  match.tap(at(5, 2)); match.tap(at(4, 3)); await pass(3000)
  const moves = saved().moves.length, before = match.view.pieces
  match.help(true)
  match.tap(at(5, 4))
  assert.equal(match.view.explain?.name, 'man')
  match.tap(null)
  assert.equal(match.view.explain?.name, 'board')
  match.undo(); match.hint(); match.grab(at(5, 4)); await pass(2000)
  assert.equal(match.view.hint, null)
  match.help(false)
  assert.equal(match.view.mode, 'play')
  assert.equal(match.view.explain, null)
  assert.deepEqual(match.view.pieces, before)
  assert.equal(saved().moves.length, moves)
})

test('a hint shows a legal path and goes away with the move', async () => {
  const { match, pass } = setup()
  match.hint(); await pass(10)
  const { path, why } = match.view.hint!
  assert.ok(game.moves(game.start(1, 2)).some((m) => m.path.join() === path.join()))
  assert.ok(why)
  match.tap(path[0]); match.tap(path[1])
  assert.equal(match.view.hint, null)
})

const gift = position(0, [[at(5, 2), at(7, 0)], [at(3, 4), at(0, 1)]])

test('level 1 warns before the computer takes, with take-back and keep', async () => {
  const { match, pass } = setup({ saved: savedFrom(gift, ['person', 1]) })
  match.tap(at(5, 2)); match.tap(at(4, 3)); await pass(3000)
  assert.deepEqual(match.view.warning, { cells: [at(4, 3)], why: 'open' })
  assert.ok(!match.view.thinking)
  match.undo()
  assert.equal(match.view.warning, null)
  assert.equal(match.view.turn, 0)
  match.tap(at(5, 2)); match.tap(at(4, 3)); await pass(400)
  match.keepMove()
  assert.ok(match.view.thinking)
  await pass(3000)
  assert.equal(match.view.pieces.filter((p) => p.seat === 0).length, 1)
  const other = setup({ saved: savedFrom(gift, ['person', 2]) })
  other.match.tap(at(5, 2)); other.match.tap(at(4, 3)); await other.pass(400)
  assert.equal(other.match.view.warning, null)
})

const winning = position(0, [[at(5, 2)], [at(4, 3)]])

test('the end: result, three wins offer the next level, undo takes the count back', async () => {
  const one = setup({ saved: savedFrom(winning, ['person', 2], { count: { level: 2, wins: 2, losses: 0 } }) })
  one.match.tap(at(5, 2)); one.match.tap(at(3, 4)); await one.pass(500)
  assert.equal(one.match.view.mode, 'over')
  assert.deepEqual(one.match.view.result?.winners, [0])
  assert.equal(one.match.view.offer, 'up')
  assert.ok(one.types().includes('over'))
  assert.ok(one.saved().over && !canContinue(one.saved()))
  one.match.undo()
  assert.equal(one.match.view.mode, 'play')
  assert.equal(one.saved().count?.wins, 2)
  one.match.tap(at(5, 2)); one.match.tap(at(3, 4)); await one.pass(500)
  one.match.again(3)
  assert.equal(one.match.view.seats[1].player, 3)
  assert.equal(one.match.view.mode, 'play')
  assert.equal(one.saved().count, null)
  assert.equal(one.match.view.pieces.length, 24)
})

test('three losses offer the level below', async () => {
  const losing = position(0, [[at(5, 2)], [at(3, 4), at(0, 1)]])
  const { match, pass } = setup({ saved: savedFrom(losing, ['person', 2], { count: { level: 2, wins: 0, losses: 2 } }) })
  match.tap(at(5, 2)); match.tap(at(4, 3)); await pass(3000)
  assert.equal(match.view.mode, 'over')
  assert.equal(match.view.offer, 'down')
})

test('saving after each move, and going on after closing', async () => {
  const first = setup()
  for (let i = 0; i < 4; i++) { const m = first.match; m.tap(m.view.from[0]); m.tap(m.view.to[0].cell); await first.pass(4000) }
  const data = JSON.parse(JSON.stringify(first.saved())) as SavedMatch
  assert.ok(canContinue(data))
  const second = setup({ saved: data })
  assert.deepEqual(second.match.view.pieces, first.match.view.pieces)
  assert.equal(second.match.view.turn, first.match.view.turn)
  second.match.undo()
  assert.ok(second.match.view.canUndo)
  // Closed while the computer was thinking: it thinks again.
  const third = setup({ saved: { ...data, moves: data.moves.slice(0, 3) } })
  assert.ok(third.match.view.thinking)
  await third.pass(3000)
  assert.equal(third.match.view.turn, 0)
  // Broken data starts a new match, and so does `fresh`.
  assert.equal(setup({ saved: { ...data, moves: [{ path: [1, 2], take: [] }] } }).match.view.pieces.length, 24)
  assert.ok(!setup({ saved: data, fresh: true }).match.view.canUndo)
})

test('the other side can start', async () => {
  const { match, pass } = setup({ first: 1 })
  assert.deepEqual(match.view.seats.map((s) => s.player), [2, 'person'])
  assert.ok(match.view.thinking)
  assert.equal(match.view.canUndo, false)
  await pass(3000)
  assert.equal(match.view.turn, 1)
  assert.equal(match.view.viewer, 1)
})

test('without anybody who plays the steps, the match goes on', async () => {
  const alone = setup({}, false)
  alone.match.tap(at(5, 2)); alone.match.tap(at(4, 3)); await alone.pass(3000)
  assert.equal(alone.match.view.turn, 0)
  const deaf = setup({}, false)
  deaf.match.on(() => {})
  deaf.match.tap(at(5, 2)); deaf.match.tap(at(4, 3)); await deaf.pass(9000)
  assert.equal(deaf.match.view.turn, 0)
})

test('lessons: shown, tried, missed, repeated, and finished', async () => {
  const { match, pass, saved } = setup({ lesson: 2 })
  assert.equal(match.view.lesson?.state, 'show')
  assert.ok(match.view.hint)
  await pass(3000)
  assert.equal(match.view.lesson?.state, 'try')
  match.tap(at(6, 1)); match.tap(at(2, 5)); await pass(2000)
  assert.equal(match.view.lesson?.task, 1)
  match.tap(at(7, 2)); match.tap(at(5, 4)); await pass(400); match.tap(at(3, 2)); await pass(2000)
  assert.equal(match.view.lesson?.state, 'again')
  assert.equal(match.view.pieces.length, 6, 'the task starts again')
  match.help(true); match.tap(at(7, 2)); match.help(false)
  match.tap(at(7, 2)); match.tap(at(1, 4)); await pass(2000)
  assert.equal(match.view.lesson?.state, 'done')
  match.repeatLesson()
  assert.equal(match.view.lesson?.task, 0)
  match.nextLesson()
  assert.equal(match.view.lesson?.index, 3)
  assert.equal(saved(), null)
})

test('every lesson can be finished with its own hints, also with help in between', async () => {
  for (let index = 0; index < game.lessons.length; index++) {
    const { match, pass } = setup({ lesson: index })
    for (let i = 0; i < 200 && match.view.lesson?.state !== 'done'; i++) {
      if (i % 9 === 1) { match.help(true); await pass(700); match.help(false) }
      if (!match.view.from.length && (match.view.busy || match.view.lesson?.state === 'show' || i % 2)) { await pass(500); continue }
      match.hint(); await pass(5)
      const path = match.view.hint?.path
      if (!path) continue
      match.tap(path[0]); match.tap(path[path.length - 1])
      if (match.view.warning) match.keepMove()
      await pass(1500)
      if (match.view.warning) match.keepMove()
    }
    assert.equal(match.view.lesson?.state, 'done', `lesson ${index}`)
  }
})

test('random fingers never break a match', async () => {
  for (let seed = 0; seed < 30; seed++) {
    const random = rng(seed), people = seed % 3 === 0
    const { match, pass, saved } = setup({ seed, seats: seats('person', people ? 'person' : ((seed % 4) + 1) as Level) })
    for (let i = 0; i < 400; i++) {
      const v = match.view, x = random()
      if (x < 0.5) { const go = v.held === null ? v.from : v.to.map((t) => t.cell); match.tap(go.length ? pick(go, random) : Math.floor(random() * 64)) }
      else if (x < 0.55) match.tap(Math.floor(random() * 64))
      else if (x < 0.6 && v.from.length) { match.grab(pick(v.from, random)); match.drop(random() < 0.5 ? null : Math.floor(random() * 64)) }
      else if (x < 0.63) match.undo()
      else if (x < 0.66) match.agreeUndo(random() < 0.5)
      else if (x < 0.69) match.hint()
      else if (x < 0.73) match.help(!(v.mode === 'help'))
      else if (x < 0.76) match.keepMove()
      else if (x < 0.77 && v.mode === 'over') match.again()
      else await pass(random() * 900)
    }
    match.help(false); match.agreeUndo(false); match.keepMove(); await pass(6000)
    const v = match.view
    assert.ok(!v.busy && !v.thinking, `seed ${seed} stands still`)
    assert.ok(v.mode === 'over' || v.warning || v.from.length, `seed ${seed} can go on`)
    if (saved()) {
      const s = (saved().moves as any[]).reduce((t, m) => game.apply(t, m), saved().start as State)
      assert.equal(game.turn(s), v.turn)
      if (!v.to.length) assert.deepEqual(v.pieces, game.pieces(s, null))
    }
  }
})

test('a warning that comes late or never does not hold the match up', async () => {
  for (const warn of [() => new Promise<null>(() => {}), () => Promise.reject(new Error('x'))]) {
    const { match, pass } = setup({ saved: savedFrom(gift, ['person', 1]), thinker: { ...quick, warn } })
    match.tap(at(5, 2)); match.tap(at(4, 3)); await pass(4000)
    assert.equal(match.view.warning, null)
    assert.notEqual(match.view.canUndo && match.view.turn === 1 && !match.view.busy, true)
  }
})

test('a silent thinker still gives a hint', async () => {
  const { match, pass } = setup({ thinker: { ...quick, hint: () => new Promise(() => {}) } })
  match.hint(); await pass(1600)
  assert.ok(match.view.hint)
})

test('promotion asks for the new piece, and undo or a pick answers', async () => {
  const index = chess.lessons.findIndex((l) => l.id === 'promote'), { start } = chess.lessons[index].tasks[0]
  const saved = { ...savedFrom(start as any, ['person', 'person']), game: 'chess' as const }
  const { match, events, pass } = setup({ game: chess, seats: seats('person', 'person'), saved, thinker: { ...quick, warn: async () => null } })
  match.tap(11); match.tap(3); await pass(400)
  assert.deepEqual(match.view.choose, { kinds: ['queen', 'rook', 'bishop', 'knight'] })
  assert.equal(match.view.pieces.find((p) => p.cell === 3)?.kind, 'pawn', 'the pawn already stands there')
  match.tap(3); match.tap(20); match.tap(null); match.pick('king'); match.drop(3)
  assert.ok(match.view.choose, 'only a pick answers')
  match.help(true)
  assert.equal(match.view.choose, null)
  match.help(false)
  assert.ok(match.view.choose)
  match.undo()
  assert.equal(match.view.choose, null)
  assert.equal(match.view.pieces[0].cell, 11)
  match.grab(11); match.drop(3); await pass(400)
  match.pick('knight'); await pass(400)
  assert.deepEqual([match.view.choose, match.view.pieces[0].kind, match.view.pieces[0].cell], [null, 'knight', 3])
  assert.deepEqual(events.filter((e) => e.type === 'steps').slice(-2).map((e) => e.steps[0].do), ['move', 'become'])
})

test('alert: check and the forced jump, only while a person has to move', async () => {
  const jump = setup({ saved: savedFrom(position(0, [[at(5, 2), at(5, 6)], [at(4, 3), at(0, 1)]]), ['person', 2]) })
  const must = { rule: 'mustJump', cells: [at(5, 2)] }
  assert.deepEqual(jump.match.view.alert, must)
  jump.match.help(true)
  assert.equal(jump.match.view.alert, null)
  jump.match.help(false)
  jump.match.tap(at(5, 2))
  assert.deepEqual(jump.match.view.alert, must, 'stays while the piece is lifted')
  jump.match.tap(at(3, 4))
  assert.equal(jump.match.view.alert, null, 'not during the picture')
  await jump.pass(400)
  assert.equal(jump.match.view.alert, null, 'not in the turn of the computer')
  assert.equal(setup().match.view.alert, null)
  const won = setup({ saved: savedFrom(winning, ['person', 2]) })
  won.match.tap(at(5, 2)); won.match.tap(at(3, 4)); await won.pass(500)
  assert.deepEqual([won.match.view.mode, won.match.view.alert], ['over', null])

  const { start } = chess.lessons.find((l) => l.id === 'check')!.tasks[0]
  const saved = { ...savedFrom(start as any, ['person', 'person']), game: 'chess' as const }
  const { match } = setup({ game: chess, seats: seats('person', 'person'), saved })
  assert.equal(match.view.alert?.rule, 'check')
  assert.deepEqual([...match.view.alert!.cells].sort(), [at(0, 4), at(7, 4)], 'the attacker and the king')
})

test('a lesson waits for the end of the spoken rule, and not for ever', async () => {
  for (const [until, opens] of [[5000, 5600], [1e9, 9800]] as const) {
    let silent = false
    const s = setup({ lesson: 0, speaking: () => !silent })
    await s.pass(until === 1e9 ? 7500 : until)
    assert.equal(s.match.view.lesson?.state, 'show')
    silent = until !== 1e9
    await s.pass(opens - (silent ? until : 7500))
    assert.equal(s.match.view.lesson?.state, 'try')
  }
})

test('a task can have its own line', async () => {
  const { match, pass } = setup({ lesson: game.lessons.findIndex((l) => l.id === 'crown') })
  assert.equal(match.view.lesson?.say, 'crownSay')
  await pass(3000)
  match.tap(at(1, 2)); match.tap(at(0, 1)); await pass(2000)
  assert.equal(match.view.lesson?.task, 1)
  assert.equal(match.view.lesson?.say, 'kingJumpSay')
})

test('find the jump: nothing glows until the first wrong tap, and then the rule comes', async () => {
  const index = game.lessons.findIndex((l) => l.id === 'mustJump')
  const wrong = setup({ lesson: index }), right = setup({ lesson: index }), idle = setup({ lesson: index })
  for (const s of [wrong, right, idle]) { await s.pass(3000); assert.equal(s.match.view.lesson?.state, 'try'); assert.deepEqual(s.match.view.from, []) }
  assert.equal(wrong.match.grab(at(5, 0)), false)
  wrong.match.tap(at(5, 0))
  assert.ok(wrong.types().includes('refuse'))
  assert.deepEqual(wrong.match.view.from, [at(5, 4)])
  assert.equal(wrong.match.view.lesson?.say, 'mustJump')
  right.match.tap(at(5, 4))
  assert.notEqual(right.match.view.held, null)
  assert.deepEqual(right.match.view.to, [{ cell: at(3, 2), capture: true }])
  right.match.tap(at(3, 2)); await right.pass(1500)
  assert.equal(right.match.view.lesson?.task, 1)
  assert.equal(right.match.view.lesson?.say, 'mustJumpSay')
  await idle.pass(8100)
  assert.deepEqual([idle.match.view.hint?.path, idle.match.view.from], [[at(5, 4), at(3, 2)], [at(5, 4)]])
})

test('without a touch: the hand after 8 s in a lesson, a pulse after 15 s at level 1', async () => {
  const lesson = setup({ lesson: 0 })
  await lesson.pass(3000)
  await lesson.pass(5000)
  lesson.match.tap(at(0, 1))
  await lesson.pass(7000)
  assert.equal(lesson.match.view.hint, null, 'a touch starts the wait again')
  await lesson.pass(1100)
  assert.ok(lesson.match.view.hint)
  const first = setup({ seats: seats('person', 1) }), second = setup({ seats: seats('person', 2) })
  await first.pass(14000); await second.pass(60000)
  assert.ok(!first.match.view.nudge && !second.match.view.nudge)
  await first.pass(1100)
  assert.ok(first.match.view.nudge)
  first.match.tap(at(5, 2))
  assert.ok(!first.match.view.nudge)
  await first.pass(15100)
  assert.ok(first.match.view.nudge, 'again with a lifted piece')
  first.match.help(true)
  assert.ok(!first.match.view.nudge)
})

test('the end of a match closes the thinker and leaves no timer', () => {
  let closed = 0
  const s = setup({ seats: seats('person', 1), thinker: { ...quick, close: () => { closed++ } } })
  s.match.stop()
  assert.deepEqual([closed, s.open()], [1, 0])
})

test('each lesson position has its own pieces, and its steps and events use the same ids', async () => {
  const { match, events, pass } = setup({ lesson: 1 })
  const first = match.view.pieces.map((p) => p.id)
  await pass(3000)
  assert.deepEqual(match.view.pieces.map((p) => p.id), first, 'the same position keeps its pieces')
  match.tap(at(5, 2)); match.tap(at(3, 4)); await pass(1500)
  assert.equal(match.view.lesson?.task, 1)
  const second = match.view.pieces
  assert.ok(second.every((p) => !first.includes(p.id)))
  const mark = events.length
  match.tap(at(4, 5))
  assert.ok(second.some((p) => p.id === match.view.held && p.cell === at(4, 5)))
  match.tap(at(2, 3))
  const now = events.slice(mark), steps = now.flatMap((e) => (e.type === 'steps' ? e.steps : []))
  assert.ok(now.some((e) => e.type === 'lift' && e.id === second.find((p) => p.cell === at(4, 5))!.id))
  await pass(400)
  assert.deepEqual(play(second, steps), match.view.pieces)
})

test('a piece that was crowned in the demonstration does not change back', async () => {
  const { match, pass } = setup({ lesson: game.lessons.findIndex((l) => l.id === 'crown') })
  const id = match.view.pieces.find((p) => p.cell === at(1, 2))!.id
  await pass(3000)
  const man = match.view.pieces.find((p) => p.cell === at(1, 2))!
  assert.equal(man.kind, 'man')
  assert.notEqual(man.id, id)
})

test('en passant: the enemy goes two steps first', async () => {
  const { match, events, pass } = setup({ game: chess, thinker: thinks(chess), lesson: chess.lessons.findIndex((l) => l.id === 'enPassant') })
  assert.ok(match.view.pieces.some((p) => p.cell === 12) && !match.view.hint)
  const enemy = match.view.pieces.find((p) => p.cell === 12)!.id
  await pass(1400)
  assert.deepEqual(events.filter((e) => e.type === 'steps').map((e) => e.steps[0]), [{ beat: 0, do: 'move', id: enemy, to: 28, how: 'step' }])
  assert.deepEqual((match.view as MatchView).hint?.path, [27, 20])
  await pass(5000)
  assert.equal(match.view.lesson?.state, 'try')
  match.tap(27); match.tap(20); await pass(400)
  assert.ok(!match.view.pieces.some((p) => p.id === enemy))
})

test('two ways: the rest is played out', async () => {
  const { match, pass } = setup({ game: four, thinker: thinks(four), lesson: four.lessons.findIndex((l) => l.id === 'two') })
  const before = match.view.pieces.length
  await pass(4000)
  const path = match.view.from.find((c) => c % 7 === 4)!
  match.tap(path); await pass(400)
  assert.equal(match.view.pieces.length, before + 1)
  await pass(2200)
  assert.equal(match.view.pieces.length, before + 3)
  const s = [1, 2, 3, 4, 5].map((c) => match.view.pieces.filter((p) => p.seat === 0 && p.cell % 7 === c).length)
  assert.ok(s.filter(Boolean).length >= 4, 'four in a line')
  await pass(2000)
  assert.equal(match.view.lesson?.state, 'done')
})

test('mancala: an extra turn has a signal, and only then', async () => {
  const { match, pass } = setup({ game: mancala, seats: seats('person', 'person'), thinker: thinks(mancala) })
  assert.equal(match.view.extra, null)
  match.tap(2)
  assert.equal(match.view.extra, null, 'not while the stones still move')
  await pass(400)
  assert.deepEqual([match.view.turn, match.view.extra], [0, { rule: 'extraTurn', cells: [6] }])
  match.tap(0); await pass(400)
  assert.deepEqual([match.view.turn, match.view.extra], [1, null])
})

test('level 1 warns before a won match ends in stalemate', async () => {
  // Queen to b6 leaves the king in the corner without a move.
  const start = place('k7/8/8/8/8/1Q6/8/4K3')
  const open = () => setup({ game: chess, thinker: thinks(chess), saved: { ...savedFrom(start as any, ['person', 1]), game: 'chess' } })
  const one = open()
  one.match.tap(41); one.match.tap(17); await one.pass(400)
  assert.deepEqual(one.match.view.warning, { cells: [0], why: 'stalemate' })
  assert.equal(one.match.view.result, null)
  one.match.undo()
  assert.deepEqual([one.match.view.warning, one.match.view.turn], [null, 0])
  one.match.tap(41); one.match.tap(17); await one.pass(400)
  one.match.keepMove()
  assert.equal((one.match.view as MatchView).result?.why, 'stalemate')
  const two = setup({ game: chess, thinker: thinks(chess), saved: { ...savedFrom(start as any, ['person', 2]), game: 'chess' } })
  two.match.tap(41); two.match.tap(17); await two.pass(400)
  assert.equal(two.match.view.mode, 'over')
})

test('the short match in a lesson: hint, undo and help work, and help leads back to the same match', async () => {
  for (const g of [game, chess, four] as any[]) {
    const { match, pass } = setup({ game: g, thinker: thinks(g), lesson: g.lessons.findIndex((l: any) => l.id === 'match') })
    for (let i = 0; i < 40 && !match.view.lesson?.free; i++) {
      assert.equal(match.view.lesson?.free, false)
      const path = match.view.hint?.path
      if (match.view.lesson?.state !== 'show' && path) { match.tap(path[0]); if (path.length > 1) match.tap(path[1]) }
      else if (match.view.lesson?.state !== 'show') match.hint()
      await pass(1000)
    }
    assert.ok(match.view.lesson?.free, g.id)
    const start = match.view.pieces
    assert.equal(match.view.canUndo, false)
    match.hint(); await pass(10)
    assert.ok(match.view.hint)
    // Any move will do, not only the hint.
    const path = [match.view.from[0]]
    match.tap(path[0]); if (match.view.to.length) { path.push(match.view.to[0].cell); match.tap(path[1]) }
    await pass(400)
    if (match.view.warning) match.keepMove()
    match.help(true); await pass(3000)
    const during = match.view.pieces
    match.tap(path.at(-1)!)
    assert.ok(match.view.explain)
    match.help(false)
    assert.deepEqual(match.view.pieces, during)
    assert.ok(match.view.lesson?.free && match.view.mode === 'lesson')
    await pass(1500)
    assert.equal(match.view.turn, 0, `${g.id}: the computer answered`)
    assert.ok(match.view.canUndo)
    match.undo()
    assert.deepEqual(match.view.pieces, start)
  }
})
