/**
 * From a finger to the match: which cell it means, and what is a tap and what is a drag. It knows no page and no canvas,
 * so tests/touch.test.ts can tap all over a board.
 *
 * A tap means what lay under the finger when it came DOWN. A piece that was lifted by this very touch stays lifted, also
 * when its head now stands in front of a cell that it can go to. Only the next tap plays.
 */
import { Plane, Raycaster, Vector2, Vector3, type PerspectiveCamera } from 'three'
import type { Cell, Match, MatchView } from '../contract.ts'
import { LIFT, type Cast, type Puppet } from './cast.ts'
import { clamp, easeInOut } from './clock.ts'
import type { Ground } from './ground.ts'
import type { Touch } from './input.ts'

/** What the finger acts on. Null while no board is open. */
export type World = { ground: Ground; cast: Cast; match: Match; view: MatchView; flip: boolean; width: number; height: number }
type Press = {
  /** Under the finger when it came down. */ cell: Cell | null
  /** This touch moves a piece. */ grabbed: boolean
  finger: boolean; rushed: boolean
  /** The piece that was already lifted and lies under the finger too. A drag takes it. */ held: Cell | null
  /** Where the finger came down, at the height of a lifted piece. */ from: Vector3 | null
  /** The dragged piece was once outside of its own cell. */ left: boolean
}
/** A finger hides the piece, so the piece goes ahead of it by this much. */
const AHEAD = 0.34

export function createTouch(camera: PerspectiveCamera, world: () => World | null, wake: () => void) {
  const ray = new Raycaster(), plane = new Plane(new Vector3(0, 1, 0), 0), point = new Vector3(), a = new Vector3(), b = new Vector3()
  let w: World, press: Press | null = null, near: Cell | null = null, unsure: { cells: Cell[]; until: number } | null = null
  const open = (): boolean => { const now = world(); if (now) w = now; return !!now }
  const targets = () => w.view.to.map((t) => t.cell), own = (): Puppet | undefined => (w.view.held === null ? undefined : w.cast.puppets.get(w.view.held))
  const half = (c: Cell) => w.ground.spot?.(c) ?? w.ground.size

  /* ---------- Which cell ---------- */
  function aimRay(x: number, y: number) { ray.setFromCamera(new Vector2((x / w.width) * 2 - 1, 1 - (y / w.height) * 2), camera) }
  /** The place under the finger, at a height above the board or on the front of an upright one. */
  function floorAt(x: number, y: number, high: number): Vector3 | null { aimRay(x, y); const s = w.ground.standing; plane.normal.set(0, s ? 0 : 1, s ? 1 : 0); plane.constant = s ? -s.z : -high; return ray.ray.intersectPlane(plane, point) }
  /** A tall figure is found by its head and not by the cell behind it. */
  function figureAt(x: number, y: number): Puppet | null {
    aimRay(x, y); let best: Puppet | null = null, d = Infinity
    for (const p of w.cast.puppets.values()) { const body = w.ground.pieces.body(p.kind), tall = body.height * p.size; if (tall < 0.6) continue; for (let i = 1; i <= 7; i++) { const h = p.pos.y + (tall * i) / 7, t = (h - ray.ray.origin.y) / ray.ray.direction.y; ray.ray.at(t, b); if (t < d && Math.hypot(b.x - p.pos.x, b.z - p.pos.z) < body.radius * p.size) { d = t; best = p } } }
    return best
  }
  /** How far a finger is from a piece, in squares. `p`: its place on the floor. Counts from the middle, the body, the head, and weakly from the front edge. */
  function reach(q: Puppet, p: Vector3): number {
    const held = q.id === w.view.held, tall = w.ground.pieces.body(q.kind).height * q.size
    // A point of the piece, as it is seen on the floor.
    const from = (v: Vector3, high: number, front = 0) => { b.set(v.x, v.y + high, v.z + front).sub(camera.position); b.multiplyScalar((0.15 - camera.position.y) / b.y).add(camera.position); return Math.hypot(b.x - p.x, b.z - p.z) }
    if (tall <= 0.6) return Math.min(Math.hypot(q.base.x - p.x, q.base.z - p.z), held ? from(q.pos, tall / 2) : Infinity)
    const low = Math.min(from(q.base, 0.02), 3 * from(q.base, 0.02, 0.3))
    // The head of the lifted piece does not count, because it stands in front of the cell that it can go to.
    return held ? Math.min(low, from(q.pos, tall / 2)) : Math.min(low, from(q.base, tall / 2), from(q.base, tall * 0.88))
  }
  /** The target whose own floor is under the finger, while a piece is lifted. */
  function floorOfTarget(x: number, y: number): Cell | null {
    if (w.ground.standing || w.view.held === null) return null
    const p = floorAt(x, y, 0.02); if (!p) return null
    for (const c of targets()) { w.cast.at(c, a); if (Math.max(Math.abs(a.x - p.x), Math.abs(a.z - p.z)) <= half(c)) return c }
    return null
  }
  /** What a finger points at: the place, and the cell. What can move or be reached goes first, also behind a tall figure that cannot move. */
  function touched(x: number, y: number): { p: Vector3 | null; cell: Cell | null } {
    const { ground: g, view: v, cast } = w, help = v.mode === 'help' || !!v.explain, aimed = help ? null : floorOfTarget(x, y)
    if (g.touch) {
      const figure = figureAt(x, y); if (figure && !(aimed !== null && figure.id === v.held)) return { p: point.copy(figure.base), cell: figure.cell }
      const p = floorAt(x, y, 0.15); if (!p) return { p, cell: null }; const q = p.clone(); if (w.flip && !g.standing) { q.x *= -1; q.z *= -1 } return { p, cell: g.touch(q, help || !(v.from.length + v.to.length) ? g.cells : [...v.from, ...targets()]) }
    }
    const p = floorAt(x, y, 0.15); if (!p) return { p, cell: null }
    const live = new Set(help ? [] : [...v.from, ...targets()]), mine = own()?.cell, full = new Map<Cell, number>()
    // The body of the lifted piece never hides the floor that it can go to.
    if (mine !== undefined) { if (aimed === null) live.add(mine); else if (mine !== aimed) live.delete(mine) }
    for (const q of cast.puppets.values()) full.set(q.cell, Math.min(full.get(q.cell) ?? 9, reach(q, p)))
    // Inside of one empty square the next one does not count, only figures that stand in front.
    if (aimed !== null) for (const c of targets()) if (c !== aimed && !full.has(c)) live.delete(c)
    const nearest = (cells: Iterable<Cell>, most: number) => { let best: Cell | null = null, d = most; for (const c of cells) { let e = full.get(c); if (e === undefined) { cast.at(c, a); e = Math.hypot(a.x - p.x, a.z - p.z) + (help ? 0.15 : 0) } if (e < d) { d = e; best = c } } return best }
    return { p, cell: nearest(live, 0.6) ?? aimed ?? nearest(g.cells, 0.75) }
  }
  /** Targets whose edge is within 0.35 of a square. Two of them when neither is clearly nearer. */
  function beside(p: Vector3): Cell[] {
    const g = w.ground, s = g.standing, close = targets().map((c) => { w.cast.at(c, a); return { c, d: Math.max(Math.abs(a.x - p.x), s ? Math.abs(a.y + s.up - p.y) : Math.abs(a.z - p.z)) - half(c) } }).filter((t) => t.d < 0.7 * g.size).sort((x, y) => x.d - y.d)
    return close.filter((t) => t.d - close[0].d < 0.15).slice(0, 2).map((t) => t.c)
  }

  /* ---------- Drag ---------- */
  /** Where the piece goes when it is let go here. Null: its own cell is nearer, or nothing is near. */
  function under(p: Puppet): Cell | null {
    if (!p.drag) return null; let best: Cell | null = null, d = Math.min(1.5, Math.hypot(p.base.x - p.drag.x, p.base.z - p.drag.z))
    for (const c of targets()) { w.cast.at(c, a); const e = Math.hypot(a.x - p.drag.x, a.z - p.drag.z); if (e < d || (c === p.cell && press?.left && e <= d)) { d = e; best = c } } return best
  }
  /** The piece keeps its place at the finger, so that a tall one that was taken by its head does not jump ahead. On a longer way it comes under the finger. */
  function carry(p: Puppet, to: Vector3, t: Press) {
    const from = (t.from ??= to.clone()), x = to.x - from.x, z = to.z - from.z, k = easeInOut(clamp((Math.hypot(x, z) - 1.25) / 1.5)), h = w.ground.frame.half
    const px = p.base.x + x, pz = p.base.z + z, ahead = t.finger ? AHEAD : 0
    ;(p.drag ??= new Vector3()).set(clamp(px + (to.x - px) * k, -h[0] - 1, h[0] + 1), 0, clamp(pz + (to.z - ahead - pz) * k, -h[1] - 0.6, h[1] + 0.4))
    if (Math.max(Math.abs(p.drag.x - p.base.x), Math.abs(p.drag.z - p.base.z)) > half(p.cell)) t.left = true
  }

  /* ---------- Finger ---------- */
  const on: Touch = {
    down(x, y, finger) {
      if (!open()) return
      const { cast, view, match } = w; press = { cell: null, grabbed: false, finger, rushed: false, held: null, from: null, left: false }
      const hit = touched(x, y)
      if (cast.line.busy || view.busy) {
        cast.rush(); wake(); if (view.lesson?.state === 'show') { press.rushed = true; match.tap(hit.cell); return }
        // The last pieces still land, but it is the player's turn: a touch on what can move already counts, and with a lifted piece also one on
        // a target or close beside it. Only an earlier touch lifts a piece, so one tap still never plays. Anything else only hurries the picture.
        const goes = (c: Cell | null) => view.held !== null && c !== own()?.cell && ((c !== null && targets().includes(c)) || (!!hit.p && beside(hit.p).length > 0))
        if (view.busy || !((hit.cell !== null && view.from.includes(hit.cell)) || goes(hit.cell))) { press.rushed = true; return }
      }
      const cell = hit.cell, held = own(); press.cell = cell
      press.held = hit.p && held && reach(held, hit.p) < 0.5 ? held.cell : null; press.from = floorAt(x, y, w.ground.lift ?? LIFT)?.clone() ?? null
      if (cell !== null && view.mode !== 'help' && !view.explain && !targets().includes(cell)) press.grabbed = match.grab(cell)
      wake()
    },
    move(x, y, far) {
      const t = press; if (!t || t.rushed || !far || !open()) return
      // The lifted piece can also be dragged by its head, which lies over a target.
      if (!t.grabbed && t.held !== null) { t.grabbed = w.match.grab(t.held); t.held = null; open() }
      const p = own(), to = t.grabbed && p ? floorAt(x, y, w.ground.lift ?? LIFT) : null; if (!p || !to) return
      carry(p, to, t); near = under(p); if (near === p.cell) near = null; wake()
    },
    up(x, y, far) {
      const t = press; if (!t || t.rushed || !open()) { press = null; return }
      const { cast, view, match } = w, p = own()
      if (far && t.grabbed && t.left) { const to = p ? under(p) : null; press = null; near = null; match.drop(to); wake(); return }
      // From here on it is a tap, also when the finger trembled. It never looks at the board again: the lifted piece may cover it now.
      press = null; near = null; if (p) p.drag = null; wake()
      if (t.grabbed) { match.tap(t.cell); return }
      const hit = touched(x, y); if (far && hit.cell !== t.cell) return
      let cell = t.cell
      // A tap beside a target still counts, when it is near its edge and only one is near.
      if (hit.p && p && !view.explain && view.mode !== 'help' && !(cell !== null && (view.from.includes(cell) || cell === p.cell || targets().includes(cell)))) {
        const close = beside(hit.p); if (close.length > 1) { cast.refuse(p.cell); unsure = { cells: close, until: cast.time + 0.9 }; return }
        cell = close[0] ?? cell
      }
      match.tap(cell)
    },
    cancel() { const t = press; press = null; near = null; if (t?.grabbed && open()) w.match.drop(null); wake() },
  }
  return {
    on,
    /** A new match or a new board. */ forget() { press = null; near = null; unsure = null },
    /** The piece was put down. */ rest() { near = null },
    /** The target under a dragged piece. */ get near() { return near },
    get grabbed() { return !!press?.grabbed },
    /** Two targets were equally near. They pulse for a moment. */ unsure(time: number) { if (unsure && time > unsure.until) unsure = null; return unsure },
  }
}
