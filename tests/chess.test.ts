import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { chess, danger } from '../src/sim/chess/index.ts'
import { perft } from '../src/sim/chess/engine.ts'
import { type Move, open, place, type State } from '../src/sim/chess/rules.ts'
import type { Piece } from '../src/contract.ts'

const cell = (square: string) => (8 - +square[1]) * 8 + square.charCodeAt(0) - 97
const play = (s: State, ...line: string[]) => line.reduce((t, m) => chess.apply(t, move(m)), s)
const names = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' } as const
const move = (m: string): Move => ({ from: cell(m), to: cell(m.slice(2)), ...(m[4] && { promote: names[m[4] as 'q'] }) })
const has = (s: State, m: string) => chess.moves(s).some(x => chess.same(x, move(m)))
const why = (s: State) => chess.result(s)?.why
const rules = (s: State, at: string | null) => Object.fromEntries((chess.explain(s, at === null ? null : cell(at)).now ?? []).map(n => [n.rule, n.cells]))
const cells = (...all: string[]) => all.map(cell)
function random(seed: number) { let a = seed; return () => { a = Math.imul(a ^ a >>> 15, a | 1) + 0x6d2b79f5 | 0; return ((a ^ a >>> 14) >>> 0) / 4294967296 } }

/** Plays the steps on the pieces, as the picture does. */
function shown(s: State, m: Move): Piece[] {
  let now = chess.pieces(s, null)
  for (const step of chess.steps(s, m)) {
    if (step.do === 'move') now = now.map(p => p.id === step.id ? { ...p, cell: step.to } : p)
    else if (step.do === 'capture') now = now.filter(p => p.id !== step.id)
    else if (step.do === 'become') now = now.map(p => p.id === step.id ? { ...p, kind: step.kind } : p)
    else assert.fail(step.do)
  }
  return now.sort((a, b) => a.cell - b.cell)
}

test('the number of positions matches the known counts', () => {
  open(chess.start(1, 2))
  assert.deepEqual([1, 2, 3, 4].map(perft), [20, 400, 8902, 197281])
  open(place('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R', { castle: 15 }))
  assert.deepEqual([1, 2, 3].map(perft), [48, 2039, 97862])
  // Two more known positions: en passant pins, and many promotions.
  open(place('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8'))
  assert.deepEqual([1, 2, 3, 4].map(perft), [14, 191, 2812, 43238])
  open(place('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1', { castle: 12 }))
  assert.deepEqual([1, 2, 3].map(perft), [6, 264, 9467])
})

test('the start: white is near, ids are stable', () => {
  const s = chess.start(1, 2)
  const king = chess.pieces(s, null).find(p => p.cell === 60)!
  assert.deepEqual([king.kind, king.seat, chess.turn(s)], ['king', 0, 0])
  const pawn = chess.pieces(s, null).find(p => p.cell === cell('e2'))!
  const t = play(s, 'e2e4', 'd7d5', 'e4d5')
  assert.equal(chess.pieces(t, null).find(p => p.id === pawn.id)!.cell, cell('d5'))
  assert.equal(chess.pieces(t, null).length, 31)
})

test('castling', () => {
  const s = place('r3k2r/8/8/8/8/8/8/R3K2R', { castle: 15 })
  assert.ok(has(s, 'e1g1') && has(s, 'e1c1'))
  assert.deepEqual(chess.steps(s, move('e1g1')).map(x => [x.beat, x.do, 'to' in x && x.to]), [[0, 'move', cell('g1')], [0, 'move', cell('f1')]])
  assert.match(chess.apply(s, move('e1c1')).board, /\.\.KR\.\.\.R$/)
  assert.deepEqual(chess.explain(s, cell('h1')).now, [{ rule: 'castle', cells: cells('e1', 'g1', 'h1', 'f1') }])
  // The right is lost after the king or the rook moved, and when the rook was taken.
  assert.ok(!has(play(s, 'e1e2', 'a8b8', 'e2e1', 'b8a8'), 'e1g1'))
  const rook = play(s, 'h1h2', 'a8b8', 'h2h1', 'b8a8')
  assert.ok(!has(rook, 'e1g1') && has(rook, 'e1c1'))
  assert.ok(!has(play(s, 'h1h8', 'e8d7'), 'e1g1'))
  // Not out of check, not through an attacked square, but the rook may pass one.
  assert.ok(!has(place('4r1k1/8/8/8/8/8/8/R3K2R', { castle: 3 }), 'e1g1'))
  assert.ok(!has(place('5rk1/8/8/8/8/8/8/R3K2R', { castle: 3 }), 'e1g1'))
  assert.ok(has(place('1r4k1/8/8/8/8/8/8/R3K2R', { castle: 3 }), 'e1c1'))
  assert.ok(!has(place('6k1/8/8/8/8/8/8/RN2K2R', { castle: 3 }), 'e1c1'))
})

test('en passant', () => {
  const s = play(chess.start(1, 2), 'e2e4', 'a7a6', 'e4e5', 'd7d5')
  assert.ok(has(s, 'e5d6'))
  const victim = chess.pieces(s, null).find(p => p.cell === cell('d5'))!
  assert.deepEqual(chess.steps(s, move('e5d6')).find(x => x.do === 'capture'), { beat: 0, do: 'capture', id: victim.id, by: chess.pieces(s, null).find(p => p.cell === cell('e5'))!.id })
  assert.deepEqual(rules(s, 'e5').enPassant, cells('e5', 'd6', 'd5'))
  assert.deepEqual(chess.explain(s, cell('e5')).moves.find(m => m.capture), { path: cells('e5', 'd6'), capture: cells('d5') })
  assert.ok(!has(play(s, 'h2h3', 'h7h6'), 'e5d6'))
  // Both pawns leave the row, and the king would stand open.
  const t = play(place('8/3p4/8/r3P2K/8/8/8/6k1', { turn: 1 }), 'd7d5')
  assert.ok(!has(t, 'e5d6'))
  assert.equal(t.ep, -1)
})

test('promotion: one path, four choices, queen first', () => {
  const s = place('2r1k3/3P4/8/8/8/8/8/4K3')
  const all = chess.moves(s).filter(m => m.from === cell('d7') && m.to === cell('c8'))
  assert.deepEqual(all.map(m => m.promote), ['queen', 'rook', 'bishop', 'knight'])
  assert.ok(all.every(m => String(chess.path(s, m)) === String(cells('d7', 'c8'))))
  assert.deepEqual(chess.steps(s, all[3]).map(x => [x.beat, x.do]), [[0, 'move'], [0, 'capture'], [1, 'become']])
  assert.equal(chess.pieces(chess.apply(s, all[3]), null).find(p => p.cell === cell('c8'))!.kind, 'knight')
  assert.equal(chess.apply(s, { from: cell('d7'), to: cell('c8') }).board, chess.apply(s, all[0]).board)
  assert.equal(chess.explain(s, cell('d7')).moves.filter(m => m.path[1] === cell('c8')).length, 1)
  assert.ok(rules(s, 'd7').promote)
})

test('mate, stalemate and the draws', () => {
  const mate = play(chess.start(1, 2), 'f2f3', 'e7e5', 'g2g4', 'd8h4')
  assert.deepEqual(chess.result(mate), { winners: [1], why: 'mate', cells: cells('e1', 'h4') })
  assert.deepEqual(chess.result(place('7k/5Q2/6K1/8/8/8/8/8', { turn: 1 })), { winners: [], why: 'stalemate', cells: cells('h8') })

  let s = chess.start(1, 2)
  const dance = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
  s = play(s, ...dance)
  assert.equal(chess.result(s), null)
  assert.equal(why(play(s, ...dance)), 'repetition')
  // The same squares count as another position while somebody may still castle.
  const c = play(place('4k3/8/8/8/8/8/p7/4K2R', { castle: 1 }), 'h1h2', 'e8e7', 'h2h1', 'e7e8', 'h1h2', 'e8e7', 'h2h1', 'e7e8')
  assert.equal(chess.result(c), null)
  assert.equal(why(play(c, 'h1h2')), 'repetition')

  assert.equal(chess.result(play(place('4k3/8/8/8/8/8/8/R3K3', { half: 98 }), 'a1a2')), null)
  assert.equal(why(play(place('4k3/8/8/8/8/8/8/R3K3', { half: 99 }), 'a1a2')), 'fiftyMoves')
  assert.equal(why(play(place('7k/8/6K1/8/8/8/8/R7', { half: 99 }), 'a1a8')), 'mate')

  for (const rows of ['4k3/8/8/8/8/8/8/4K3', '4k3/8/8/8/8/8/8/4KN2', '4k3/8/8/8/8/8/8/4KB2', '2b1k3/8/8/8/8/8/8/4KB2']) assert.equal(why(place(rows)), 'material', rows)
  for (const rows of ['4k3/8/8/8/8/8/8/3NKN2', '1b2k3/8/8/8/8/8/8/4KB2', '4k3/8/8/8/8/8/8/3BKN2', '4k3/p7/8/8/8/8/8/4K3', '4k3/8/8/8/8/8/8/4KR2', '4kn2/8/8/8/8/8/8/4KN2']) assert.equal(chess.result(place(rows)), null, rows)
})

test('practice boards without kings or with one piece', () => {
  const lone = place('8/8/8/8/3R4/8/8/8', { goal: 'free' })
  const after = chess.apply(lone, move('d4d8'))
  assert.deepEqual([chess.turn(after), chess.result(after), chess.moves(after).length], [0, null, 14])
  assert.equal(chess.moves(place('8/8/8/3n4/8/8/8/8', { turn: 1 })).length, 8)
  const end = chess.apply(place('8/8/3p4/8/3R4/8/8/8'), move('d4d6'))
  assert.deepEqual(chess.result(end), { winners: [0], why: 'noPieces' })
  const cross = place('8/P7/8/8/8/8/7p/8', { goal: 'cross' })
  assert.equal(chess.moves(cross).length, 1)
  assert.deepEqual(chess.result(chess.apply(cross, move('a7a8'))), { winners: [0], why: 'crossed', cells: cells('a8') })
  assert.equal(why(place('8/8/p7/P7/8/8/8/8', { goal: 'cross' })), 'stalemate')
  // Black's only pawn is blocked, so white goes on.
  const blocked = place('8/8/p7/8/P7/8/8/8', { goal: 'cross' })
  assert.deepEqual(chess.steps(blocked, move('a4a5')).at(-1), { beat: 0, do: 'move', id: 1, to: cell('a5'), how: 'step' })
  const wide = place('8/8/p7/8/P6P/8/8/8', { goal: 'cross' })
  assert.deepEqual(chess.steps(wide, move('a4a5')).at(-1), { beat: 1, do: 'pass', seat: 1 })
  assert.equal(chess.apply(wide, move('a4a5')).turn, 0)
  for (const level of [1, 2, 3, 4] as const) assert.equal(chess.think!(place('8/P7/8/8/8/2P5/7p/8', { goal: 'cross' }), level, 1, () => false).from, cell('a7'))
})

test('the question mark', () => {
  const s = chess.start(1, 2)
  for (const [at, kind, n] of [['e2', 'pawn', 2], ['b1', 'knight', 2], ['c1', 'bishop', 0], ['a1', 'rook', 0], ['d1', 'queen', 0], ['e1', 'king', 0], ['g8', 'knight', 2]] as const) {
    const x = chess.explain(s, cell(at))
    assert.deepEqual([x.name, x.rule, x.moves.filter(m => !m.faint).length, x.now], [kind, `${kind}Rule`, n, undefined])
  }
  // Who cannot move shows its pattern over the others, and the knight goes as its rule says: two, then one aside.
  const faint = (at: string) => { const { moves } = chess.explain(s, cell(at)); assert.ok(moves.every(m => m.faint)); return moves.map(m => m.path) }
  assert.deepEqual(faint('a1'), [cells('a1', 'a8'), cells('a1', 'h1')])
  assert.deepEqual(faint('c1'), [cells('c1', 'a3'), cells('c1', 'h6')])
  assert.deepEqual([faint('d1').length, faint('e1').length], [5, 5])
  assert.deepEqual(chess.explain(s, cell('b1')).moves.map(m => m.path), [cells('b1', 'b3', 'a3'), cells('b1', 'b3', 'c3')])
  assert.deepEqual(chess.explain(s, null), { name: 'chess', rule: 'goal', moves: [] })
  assert.deepEqual(chess.explain(s, cell('e5')), chess.explain(s, null))

  // Black's rook attacks. The king can go, the rook can block, the bishop can take.
  const check = place('4r1k1/8/8/8/B7/8/R7/4K3')
  const now = rules(check, null)
  assert.deepEqual(now.check, cells('e8', 'e1'))
  assert.deepEqual(now.checkCapture, cells('e8'))
  assert.deepEqual(now.checkBlock, cells('e2'))
  assert.deepEqual(now.checkMove.sort(), cells('f2', 'd2', 'd1', 'f1').sort())
  assert.deepEqual(Object.keys(rules(check, 'a4')), ['check', 'checkCapture'])
  assert.deepEqual(rules(place('4r1k1/8/8/8/8/8/4N3/4K3'), 'e2').pinned, cells('e2', 'e8', 'e1'))
  assert.equal(rules(place('4r1k1/8/8/8/8/3N4/8/4K3'), 'd3').pinned, undefined)
})

test('the warning sees pieces that are left open', () => {
  const s = place('4k3/8/8/3p4/8/2N5/8/3RK3')
  assert.deepEqual(danger(s, move('c3e4')), cells('e4'))
  assert.deepEqual(danger(s, move('c3d5')), [])
  // A guarded piece may be taken by an equal one.
  assert.deepEqual(danger(place('3rk3/8/8/8/8/8/8/R2RK3'), move('a1b1')), [])
  assert.deepEqual(danger(place('r5k1/5ppp/8/8/8/8/1N3PPP/6K1'), move('b2c4')), cells('g1'))
})

test('each lesson can be shown and solved', () => {
  assert.ok(chess.lessons.length > 6)
  for (const l of chess.lessons) {
    assert.ok(l.tasks.length || l.match, l.id)
    l.tasks.forEach((t, i) => {
      const all = chess.moves(t.start), good = all.filter(m => !t.good || t.good(t.start, m))
      assert.ok(t.show && all.some(m => chess.same(m, t.show!)), `${l.id} ${i}: show is legal`)
      assert.ok(good.some(m => chess.same(m, t.show!)), `${l.id} ${i}: show is good`)
      assert.equal(chess.result(t.start), null, `${l.id} ${i}`)
      for (const m of good) chess.steps(t.start, m)
    })
    if (l.match) assert.equal(chess.result(l.match), null)
  }
  for (const [i, way] of (['checkMove', 'checkBlock', 'checkCapture'] as const).entries()) assert.deepEqual(Object.keys(rules(chess.lessons.find(l => l.id === 'check')!.tasks[i].start, null)), ['check', way])
})

test('1,000 random games end, and the steps always lead to the next board', () => {
  const ends: Record<string, number> = {}
  for (let g = 0; g < 1000; g++) {
    const roll = random(g + 1)
    let s = chess.start(g, 2), n = 0, r = chess.result(s)
    while (!r) {
      const all = chess.moves(s)
      assert.ok(all.length && ++n < 6000)
      const m = all[Math.floor(roll() * all.length)], next = chess.apply(s, m)
      if (g < 100) {
        assert.deepEqual(shown(s, m), chess.pieces(next, null))
        assert.deepEqual(JSON.parse(JSON.stringify(next)), next)
        assert.ok(Math.abs(chess.value(next, 0)) <= 1000 && !(chess.value(next, 0) > 0 && chess.value(next, 1) > 0 && chess.value(next, 0) > 20))
      }
      s = next
      r = chess.result(s)
    }
    ends[r.why] = (ends[r.why] ?? 0) + 1
  }
  for (const end of ['mate', 'stalemate', 'material', 'fiftyMoves']) assert.ok(ends[end], `${end}: ${JSON.stringify(ends)}`)
})

test('the computer: legal, repeatable, stops on time, and sees mates', () => {
  const budget = (n: number) => () => --n < 0
  const roll = random(7)
  let s = chess.start(1, 2)
  for (let i = 0; i < 60 && !chess.result(s); i++) {
    for (const level of [1, 2, 3, 4] as const) {
      const before = JSON.stringify(s), m = chess.think!(s, level, i, budget(20))
      assert.ok(chess.moves(s).some(x => chess.same(x, m)))
      assert.deepEqual(chess.think!(s, level, i, budget(20)), m)
      assert.equal(JSON.stringify(s), before)
    }
    const all = chess.moves(s)
    s = chess.apply(s, all[Math.floor(roll() * all.length)])
  }
  // Time that is already over still gives a legal move.
  assert.ok(chess.think!(chess.start(1, 2), 4, 1, () => true))
  const one = place('6k1/5ppp/8/8/8/8/5PPP/3R2K1')
  for (const level of [3, 4] as const) assert.ok(chess.same(chess.think!(one, level, 1, budget(50)), move('d1d8')))
  // Mate in two: the rooks climb.
  const two = place('7k/8/R7/1R6/8/8/8/6K1')
  const t = chess.apply(two, chess.think!(two, 4, 1, budget(200)))
  const u = chess.apply(t, chess.moves(t)[0])
  assert.equal(why(chess.apply(u, chess.think!(u, 4, 1, budget(200)))), 'mate')
})

test('the first match starts with a free piece and no quick mate', () => {
  const start = chess.lessons.find(l => l.id === 'match')!.match!
  const mates = (s: State) => chess.moves(s).some(m => why(chess.apply(s, m)) === 'mate')
  assert.ok(!mates(start))
  for (const m of chess.moves(start)) {
    const s = chess.apply(start, m)
    assert.ok(chess.moves(s).some(r => !mates(chess.apply(s, r))), `${m.from}-${m.to}`)
  }
  assert.ok(chess.steps(start, move('a1a7')).some(s => s.do === 'capture'))
  assert.equal(danger(start, move('a1a7')).length, 0)
})

test('every key has its words', () => {
  const words = readFileSync(new URL('../src/sim/chess/WORDS.md', import.meta.url), 'utf8')
  const code = ['rules', 'lessons'].map(f => readFileSync(new URL(`../src/sim/chess/${f}.ts`, import.meta.url), 'utf8')).join('')
  const keys = [...code.matchAll(/(?:rule|why): '(\w+)'/g)].map(m => m[1])
  for (const l of chess.lessons) keys.push(l.title, l.say)
  for (const kind of ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king']) keys.push(kind, `${kind}Rule`)
  for (const key of [...keys, 'chess', 'goal', 'goalCross']) assert.ok(words.includes(`\`${key}\``), key)
})
