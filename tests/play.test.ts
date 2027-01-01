/** Every game through the match control: random fingers with undo, hint and help, and all lessons. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GameId, Level, Match, Player } from '../src/contract.ts'
import { createMatch, type Clock, type SavedMatch, type Thinker } from '../src/match/index.ts'
import { loadGame } from '../src/sim/index.ts'
import { pick, rng } from '../src/sim/rng.ts'
import { best, choose, warning } from '../src/sim/search.ts'

const settle = async () => { for (let i = 0; i < 8; i++) await Promise.resolve() }
/** The longest single piece of work on the page for each game. Printed with SHOW_TIME=1. */
const slow: Record<string, { ms: number; what: string }[]> = {}
const timed = <T>(id: string, what: string, run: () => T): T => {
  const t = performance.now(), out = run()
  ;(slow[id] ??= []).push({ ms: performance.now() - t, what })
  return out
}

function world(id: string) {
  let now = 0, count = 0
  const jobs = new Map<number, { when: number; run: () => void }>()
  const clock: Clock = { now: () => now, after(ms, run) { const n = ++count; jobs.set(n, { when: now + ms, run }); return () => { jobs.delete(n) } } }
  const pass = async (ms: number) => {
    const end = now + ms
    for (;;) {
      await settle()
      const next = [...jobs].filter(([, j]) => j.when <= end).sort((a, b) => a[1].when - b[1].when || a[0] - b[0])[0]
      if (!next) break
      jobs.delete(next[0]); now = Math.max(now, next[1].when)
      timed(id, 'timer', next[1].run)
    }
    now = end
  }
  return { clock, pass }
}
const brief = (polls: number) => { let n = 0; return () => ++n > polls }
const thinkerFor = (game: any): Thinker => ({
  warm() {}, stop() {},
  move: async (s, level, seed) => choose(game, s as any, level, seed, brief(1), 200),
  hint: async (s, seed, _ms, among) => best(game, s as any, seed, brief(1), 200, among),
  warn: async (s, m, seed) => warning(game, s as any, m, seed),
})
const table = (...players: Player[]) => players.map((player, i) => ({ player, club: `club${i}`, away: false }))
const sorted = (p: { id: number }[]) => [...p].sort((a, b) => a.id - b.id)

/** Looks at everything that must hold whenever the match rests. */
function check(game: any, match: Match, saved: SavedMatch | null, where: string) {
  const v = match.view
  if (v.busy || v.held !== null || v.choose || v.to.length || !saved || v.mode === 'help') return
  const s = saved.moves.reduce((t, m) => game.apply(t, m), saved.start)
  assert.equal(v.turn, game.turn(s), where)
  assert.deepEqual(sorted(v.pieces), sorted(game.pieces(s, v.viewer)), where)
}

async function randomMatch(id: GameId, seed: number, players: Player[]) {
  const game = await loadGame(id), random = rng(seed * 7 + 1), { clock, pass } = world(id)
  let saved: SavedMatch | null = null, steps = 0, asked = 0
  const match = createMatch({ game, seats: table(...players), seed, clock, thinker: thinkerFor(game), save: (d) => { saved = d } })
  match.on((e) => { if (e.type === 'steps') { steps++; clock.after(50, e.done) } })
  const where = () => `${id} seed ${seed} ${players.join()} ${JSON.stringify({ ...match.view, pieces: 0, explain: 0 })}`
  const act = (what: string, run: () => void) => timed(id, what, run)
  let idle = 0
  for (let i = 0; i < 12_000 && match.view.mode !== 'over'; i++) {
    const v = match.view, x = random()
    const cells = [...v.to.map((t) => t.cell), ...v.from], before = steps
    if (x < 0.01) act('undo', () => match.undo())
    else if (x < 0.018) act('hint', () => match.hint())
    else if (x < 0.03) { act('help', () => match.help(true)); act('explain', () => match.tap(cells.length ? pick(cells, random) : null)); await pass(random() * 300); act('help off', () => match.help(false)) }
    else if (x < 0.04) act('wild tap', () => match.tap(Math.floor(random() * 64)))
    else if (v.undoAsk !== null) act('agree', () => match.agreeUndo(random() < 0.7))
    else if (v.warning) { if (random() < 0.2) act('undo', () => match.undo()); else act('keep', () => match.keepMove()) }
    else if (v.viewer === null) act('curtain', () => match.openCurtain())
    else if (v.choose) { asked++; const kind = pick(v.choose.kinds, random); act('pick', () => match.pick(kind)) }
    else if (v.to.length && random() < 0.8) act('tap to', () => match.tap(pick(v.to, random).cell))
    else if (v.from.length) { const c = pick(v.from, random); act('tap from', () => match.tap(c)) }
    else await pass(random() < 0.9 ? 1000 : random() * 600)
    await pass(random() < 0.1 ? 10 : 60)
    idle = steps === before && !match.view.from.length && !match.view.to.length ? idle + 1 : 0
    assert.ok(idle < 40, `stands still: ${where()}`)
    if (i % 25 === 0) check(game, match, saved, where())
  }
  const ended = match.view.mode === 'over'
  check(game, match, saved, where())
  if (ended) assert.ok(match.view.result, where())
  match.stop()
  return { ended, asked }
}

const sets: Record<string, Player[][]> = {
  two: [['person', 'person'], ['person', 1], ['person', 2], ['person', 4], [3, 'person']],
  more: [['person', 1], ['person', 'person'], ['person', 1, 2], ['person', 'person', 3], ['person', 'person', 'person', 'person'], ['person', 4, 1, 2]],
}
const GAMES: [GameId, number, Player[][]][] = [
  ['chess', 50, sets.two], ['checkers', 20, sets.two], ['four', 20, sets.two], ['mancala', 20, sets.two], ['tictactoe', 20, sets.two],
  ['reversi', 20, sets.two], ['morris', 20, sets.two], ['dominoes', 24, sets.more], ['ludo', 24, sets.more],
]
for (const [id, count, seats] of GAMES) {
  test(`${id}: ${count} matches by random taps, with undo, hint and help`, async () => {
    let ended = 0, asked = 0
    for (let seed = 0; seed < count; seed++) { const r = await randomMatch(id, seed, seats[seed % seats.length]); ended += +r.ended; asked += r.asked }
    assert.equal(ended, count, 'all matches reach their end')
    if (id === 'chess') assert.ok(asked > 0, 'some pawns were promoted')
  })
}

test('every lesson of every game can be finished with its hints', async () => {
  for (const [id] of GAMES) {
    const game = await loadGame(id)
    for (let index = 0; index < game.lessons.length; index++) {
      const { clock, pass } = world(id), def = game.lessons[index], name = `${id} lesson ${def.id}`
      const match = createMatch({ game, seats: table('person', 1), seed: index + 1, lesson: index, clock, thinker: thinkerFor(game) })
      match.on((e) => { if (e.type === 'steps') clock.after(50, e.done) })
      let played = !def.match
      for (let i = 0; i < 4000 && match.view.lesson?.state !== 'done'; i++) {
        const v = match.view
        if (v.warning) { match.keepMove(); continue }
        if (v.choose) { match.pick(v.choose.kinds[0]); await pass(1200); continue }
        if (v.held !== null) { match.tap((v.to.find((t) => v.hint?.path.includes(t.cell)) ?? v.to[0]).cell); await pass(1200); continue }
        if (!v.from.length) { await pass(700); continue }
        if (def.match && v.lesson && JSON.stringify(v.pieces.map((p) => ({ ...p, id: p.id % 1000 }))) === JSON.stringify(game.pieces(def.match, v.viewer))) played = true
        match.hint(); await pass(5)
        const path = match.view.hint?.path
        assert.ok(path, name)
        match.tap(path[0])
        if (path.length === 1) await pass(1200)
        else if (match.view.held === null) { await pass(100); if (match.view.to.length) match.tap(path.at(-1)!); await pass(1200) }
      }
      assert.equal(match.view.lesson?.state, 'done', `${name} ${JSON.stringify({ ...match.view, pieces: 0 })}`)
      assert.ok(played, `${name}: its match comes after the tasks`)
      match.stop()
    }
  }
})

test.after(() => {
  if (!process.env.SHOW_TIME) return
  for (const [id, list] of Object.entries(slow)) {
    const top = list.sort((a, b) => b.ms - a.ms)
    console.log(id, top.slice(0, 3).map((x) => `${x.what} ${x.ms.toFixed(1)}`).join(', '), '| 99.9%:', top[Math.floor(top.length / 1000)].ms.toFixed(2), 'ms of', top.length)
  }
})
