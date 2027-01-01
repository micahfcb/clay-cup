/** Checks that every game has to pass. Used by the tests only, never by the app. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Game, Piece, Seat, Step } from '../../contract.ts'

export function random(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Plays the steps like the picture does. In a pile the pieces lie in the order in which they came. */
export function play(before: Piece[], steps: Step[]): Piece[] {
  const on = new Map(before.map((p) => [p.id, { ...p }]))
  const get = (id: number) => on.get(id) ?? assert.fail(`no piece ${id} on the board`)
  const came = new Map(before.map((p) => [p.id, p.stack ?? 0]))
  let order = 1000
  let beat = 0
  for (const step of steps) {
    assert.ok(step.beat >= beat, 'beats run forward')
    beat = step.beat
    if (step.do === 'move') {
      const p = get(step.id)
      p.cell = step.to
      came.set(p.id, order++)
    } else if (step.do === 'capture') { get(step.id); on.delete(step.id) }
    else if (step.do === 'become') {
      const p = get(step.id)
      p.kind = step.kind
      if (step.seat !== undefined) p.seat = step.seat
      delete p.hidden
    } else if (step.do === 'add') { assert.ok(!on.has(step.piece.id), 'a new id'); on.set(step.piece.id, { ...step.piece }) }
  }
  for (const p of on.values()) if (p.stack !== undefined)
    p.stack = [...on.values()].filter((q) => q.cell === p.cell && came.get(q.id)! < came.get(p.id)!).length
  return [...on.values()]
}
export const sorted = (list: Piece[]) => list.map((p) => JSON.parse(JSON.stringify(p)) as Piece).sort((a, b) => a.id - b.id)

function freeze<T>(x: T): T {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze) }
  return x
}

export function words(id: string): Set<string> {
  const text = readFileSync(new URL(`../${id}/WORDS.md`, import.meta.url), 'utf8')
  const keys = new Set<string>()
  for (const row of text.split('\n').filter((l) => l.startsWith('|')).slice(2)) {
    const [, key, line, spoken] = row.split('|').map((c) => c.trim())
    assert.ok(!keys.has(key), `${id}: ${key} twice`)
    assert.ok(line && line.split(/\s+/).length <= 4, `${id}: "${line}" is over 4 words`)
    assert.ok(spoken, `${id}: ${key} has no spoken sentence`)
    keys.add(key)
  }
  return keys
}

type Options = { games?: number; seats?: number[]; longest: number; /** Compare the picture for these viewers. */ viewers?: (seats: number) => (Seat | null)[] }
/** Random games to the end. Returns the number of plies and the results. */
export function randomGames<S, M>(game: Game<S, M>, o: Options) {
  const keys = words(game.id), why: Record<string, number> = {}
  let plies = 0, most = 0
  const games = o.games ?? 1000, seatCounts = o.seats ?? [2]
  for (const seats of seatCounts) for (let g = 0; g < games; g++) {
    const rnd = random(g * 7919 + seats)
    let s = freeze(game.start(g, seats)), n = 0
    for (;;) {
      const full = g < 20 || n % 17 === 0
      const end = game.result(s)
      const moves = game.moves(s)
      if (end) { why[end.why] = (why[end.why] ?? 0) + 1; assert.ok(keys.has(end.why), `word ${end.why}`); break }
      assert.ok(moves.length > 0, 'a move while the game runs')
      assert.ok(n < o.longest, `over ${o.longest} plies`)
      assert.ok(game.turn(s) < seats)
      const m = moves[Math.floor(rnd() * moves.length)]
      const next = freeze(game.apply(s, m))
      if (full) {
        assert.deepEqual(JSON.parse(JSON.stringify(next)), next, 'plain data')
        const paths = new Set(moves.map((x) => game.path(s, x).join()))
        assert.equal(paths.size, moves.length, 'each move has its own path')
        assert.equal(moves.filter((x) => game.same(x, m)).length, 1)
        const reason = (game as { why?(s: S, m: M): string | null }).why?.(s, m)
        if (reason) assert.ok(keys.has(reason), `word ${reason}`)
        const steps = game.steps(s, m)
        for (const viewer of o.viewers ? o.viewers(seats) : [null])
          assert.deepEqual(sorted(play(game.pieces(s, viewer), steps)), sorted(game.pieces(next, viewer)), 'the picture after the steps')
        const list = game.pieces(s, null)
        assert.equal(new Set(list.map((p) => p.id)).size, list.length, 'ids are unique')
        for (const cell of [null, ...list.map((p) => p.cell)]) {
          const e = game.explain(s, cell)
          for (const k of [e.name, e.rule, ...(e.now ?? []).map((x) => x.rule)]) assert.ok(keys.has(k), `word ${k}`)
        }
        for (let seat = 0; seat < seats; seat++) {
          const v = game.value(s, seat as Seat)
          assert.ok(Number.isFinite(v) && Math.abs(v) <= 1000, `value ${v}`)
          if (seats === 2) assert.ok(Math.abs(v + game.value(s, (1 - seat) as Seat)) < 1e-6, 'the value of one is the loss of the other')
        }
      }
      s = next
      n++
    }
    plies += n
    most = Math.max(most, n)
  }
  return { mean: Math.round(plies / games / seatCounts.length), most, why }
}

export function checkLessons<S, M>(game: Game<S, M>) {
  const keys = words(game.id)
  assert.ok(game.lessons.length >= 3 && game.lessons.length <= 6)
  for (const l of game.lessons) {
    assert.ok(keys.has(l.title) && keys.has(l.say), `words of lesson ${l.id}`)
    for (const [i, t] of l.tasks.entries()) {
      const at = `${game.id} ${l.id} ${i}`
      assert.equal(game.result(t.start), null, at)
      assert.equal(game.turn(t.start), 0, `${at}: the player sits at seat 0`)
      const moves = game.moves(t.start), good = moves.filter((m) => !t.good || t.good(t.start, m))
      assert.ok(good.length > 0, `${at}: can be solved`)
      if (t.good) assert.ok(good.length < moves.length || moves.length === 1, `${at}: a wrong move exists`)
      if (i === 0) assert.ok(t.show, `${at}: the coach shows the first one`)
      if (!t.show) continue
      assert.ok(moves.some((m) => game.same(m, t.show!)), `${at}: shown move is legal`)
      assert.ok(good.some((m) => game.same(m, t.show!)), `${at}: shown move is an answer`)
    }
  }
  const last = game.lessons.at(-1)!
  assert.ok(last.match && !game.result(last.match) && game.turn(last.match) === 0, 'the last lesson is a match')
}
