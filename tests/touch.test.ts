/** Taps all over a board, with the real camera, actors and match. Only the models are missing. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import type { Cell, Game } from '../src/contract.ts'
import { createMatch } from '../src/match/index.ts'
import { fit } from '../src/scene/camera.ts'
import { Cast } from '../src/scene/cast.ts'
import type { Ground } from '../src/scene/ground.ts'
import { createTouch } from '../src/scene/touch.ts'
import { checkers } from '../src/sim/checkers/index.ts'
import { chess } from '../src/sim/chess/index.ts'

// Sizes as in the grounds of chess and checkers, which need the page to load.
const TALL: Record<string, number> = { king: 1.59, queen: 1.33, rook: 1.08, bishop: 1.4, knight: 1.23, pawn: 0.89 }
const SCREENS = [[1280, 800], [932, 430]] as const, ITALIAN = [[52, 36], [12, 28], [62, 45], [1, 18], [61, 34], [5, 26]]
type Point = [number, number]

function table(id: 'chess' | 'checkers', [width, height]: readonly [number, number], opening: Cell[][] = []) {
  const tall = id === 'chess', ground = {
    id, size: 0.5, full: 0, floors: [], cells: Array.from({ length: 64 }, (_, i) => i), rest: (_s: number, _n: number, o: Vector3) => o.set(6, 0, 0), under: () => 0,
    at: (c: Cell, o: Vector3) => o.set((c % 8) - 3.5, 0, (c >> 3) - 3.5), frame: { half: [4.2, 4.2], top: tall ? 0.42 : 0.05, pitch: 57, fill: 0.92, angle: 11, shift: -0.02 },
    pieces: { kinds: [], careless: 0, facing: tall, body: (k: string) => (tall ? { radius: 0.38, height: TALL[k] } : { radius: 0.4, height: k === 'king' ? 0.34 : 0.19 }) },
  } as unknown as Ground
  const camera = new PerspectiveCamera(), v = fit(camera, ground.frame, width / height); camera.position.copy(v.position); camera.lookAt(v.target); camera.updateMatrixWorld()
  const match = createMatch({ game: (tall ? chess : checkers) as Game<any, any>, seed: 3, seats: [{ player: 'person', club: 'barcelona', away: false }, { player: 'person', club: 'realmadrid', away: false }], clock: { now: () => 0, after: () => () => {} } })
  const cast = new Cast(ground, () => false, () => false); let moves = 0
  match.on((e) => { if (e.type === 'steps') { moves++; e.done() } else if (e.type === 'view') { if (!e.view.busy) cast.sync(e.view.pieces, true, false); cast.hold(e.view.busy ? null : e.view.held) } })
  for (const [a, b] of opening) { match.tap(a); match.tap(b) }
  cast.sync(match.view.pieces, true, false); assert.equal(moves, opening.length); moves = 0
  const touch = createTouch(camera, () => ({ ground, cast, match, view: match.view, flip: false, width, height }), () => {}), wait = () => { for (let i = 0; i < 12; i++) cast.step(1 / 60, () => false) }
  const pixel = (x: number, z: number, y = 0): Point => { const p = new Vector3(x, y, z).project(camera); return [(p.x * 0.5 + 0.5) * width, (0.5 - p.y * 0.5) * height] }
  return {
    cast, match, pixel, width, height, held: () => match.view.pieces.find((p) => p.id === match.view.held)?.cell ?? null, moves: () => moves, where: (c: Cell) => ground.at(c, new Vector3()),
    press([x, y]: Point, ...way: Point[]) { touch.on.down(x, y, true); wait(); let end: Point = [x, y], far = false; for (end of way) { far ||= Math.hypot(end[0] - x, end[1] - y) > 11; touch.on.move(...end, far); wait() } touch.on.up(...end, far); wait() },
  }
}
const BOARDS = [['chess', []], ['chess', ITALIAN], ['checkers', []]] as const

test('one tap never plays a move, wherever it lands', () => {
  for (const screen of SCREENS) for (const [id, opening] of BOARDS) for (const tremble of [[], [[3, -4]], [[0, -13], [0, -12]]] as Point[][]) {
    const t = table(id, screen, opening as unknown as Cell[][]); let lifted = 0
    for (let i = 0; i < 48; i++) for (let k = 0; k < 24; k++) { const at: Point = [((i + 0.5) / 48) * t.width, ((k + 0.5) / 24) * t.height]; t.press(at, ...tremble.map(([x, y]): Point => [at[0] + x, at[1] + y])); if (t.held() !== null) lifted++; assert.equal(t.moves(), 0, `${id} ${screen} ${at}`); t.match.tap(null) }
    assert.ok(lifted > 30, `${id} ${screen}: ${lifted} lifted`)
  }
})

test('with a lifted piece, the whole floor of a target plays', () => {
  for (const screen of SCREENS) for (const [id, opening] of BOARDS) {
    const fresh = () => table(id, screen, opening as unknown as Cell[][]); let t = fresh(), played = 0, other = 0
    for (const from of t.match.view.from) {
      t.match.tap(from); const to = t.match.view.to.map((x) => x.cell); t.match.tap(null)
      for (const cell of to) for (const dx of [-0.45, 0, 0.45]) for (const dz of [-0.45, -0.2, 0, 0.2, 0.45]) {
        const c = t.where(cell); t.match.tap(from); t.press(t.pixel(c.x + dx, c.z + dz))
        if (t.moves()) { played++; assert.ok(t.match.view.last.includes(cell), `${id} ${screen} ${from}-${cell}`); t = fresh(); continue }
        // Only the head of another piece that can move may stand in front of it, and never in front of its middle.
        const held = t.held(); assert.ok(held !== null && held !== from && Math.abs(dz) > 0.1, `${id} ${screen} ${from}-${cell} at ${dx},${dz}: ${held} is held`); other++; t.match.tap(null)
      }
    }
    assert.ok(played > other * 4, `${id} ${screen}: ${played} played, ${other} took another piece`)
  }
})

test('a tap on its own base puts the lifted piece down', () => {
  for (const screen of SCREENS) for (const [id, opening] of BOARDS) {
    const t = table(id, screen, opening as unknown as Cell[][])
    for (const from of t.match.view.from) { const c = t.where(from), base = t.pixel(c.x, c.z); t.press(base); assert.equal(t.held(), from); t.press(base); assert.equal(t.held(), null); assert.equal(t.moves(), 0) }
  }
})

test('a drag plays where the piece is let go, also when it was taken by its head', () => {
  for (const screen of SCREENS) for (const high of [0, 0.75]) {
    // The pawn e2 one and two squares ahead, and back to its own square.
    for (const [far, last] of [[1, 44], [2, 36], [0, null]] as const) {
      const t = table('chess', screen), c = t.where(52), a = t.pixel(c.x, c.z, high), steps = [1, 2, 3, 4, 5, 6].map((i): Point => t.pixel(c.x, c.z - (far || 1) * (i / 6), high))
      t.press(a, ...steps, ...(far ? [] : [...steps].reverse().concat([a]))); assert.equal(t.moves(), far ? 1 : 0, `${screen} ${high} ${far}`); if (last !== null) assert.ok(t.match.view.last.includes(last), `${screen} ${high} ${far}: ${t.match.view.last}`); else assert.equal(t.held(), null)
    }
  }
})

/** Something on the board still lands, for longer than any tap. */
const landing = (t: ReturnType<typeof table>) => { t.cast.line.clear(); t.cast.line.add(0, 30, { run() {} }) }

test('while the last pieces land, a tap on a piece lifts it and the next tap on a target plays', () => {
  for (const screen of SCREENS) {
    const t = table('chess', screen), pawn = t.where(52), ahead = t.where(44)
    // Without a lifted piece a tap on the same target does nothing.
    landing(t); t.press(t.pixel(ahead.x, ahead.z)); t.match.tap(null); assert.equal(t.moves(), 0)
    landing(t); t.press(t.pixel(pawn.x, pawn.z)); assert.equal(t.held(), 52); assert.equal(t.moves(), 0)
    // Far from every target and every piece that can move: it only hurries the picture, and the piece stays lifted.
    landing(t); t.press(t.pixel(0, -1.5)); assert.equal(t.held(), 52); assert.equal(t.moves(), 0)
    landing(t); t.press(t.pixel(ahead.x, ahead.z)); assert.equal(t.moves(), 1); assert.ok(t.match.view.last.includes(44))
  }
})

test('while the last pieces land, one tap never plays a move either', () => {
  for (const screen of SCREENS) for (const [id, opening] of BOARDS) {
    const t = table(id, screen, opening as unknown as Cell[][]); let lifted = 0
    for (let i = 0; i < 48; i++) for (let k = 0; k < 24; k++) { const at: Point = [((i + 0.5) / 48) * t.width, ((k + 0.5) / 24) * t.height]; landing(t); t.press(at); if (t.held() !== null) lifted++; assert.equal(t.moves(), 0, `${id} ${screen} ${at}`); t.match.tap(null) }
    assert.ok(lifted > 30, `${id} ${screen}: ${lifted} lifted`)
  }
})
