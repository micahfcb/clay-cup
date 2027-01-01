/**
 * The pieces as actors: who stands where, lifting, dragging, landing, jumping, capturing, and the clay balls on the bench.
 * It reads the match and never changes it. Places are in the world, after turning the board.
 */
import { Euler, Vector3 } from 'three'
import type { Cell, Cue, Dance, Piece, Seat, Step } from '../contract.ts'
import { clamp, easeInOut, easeOut, held12, Line, toward } from './clock.ts'
import { poseOf, type Ground, type How, type Pose } from './ground.ts'
import type { Shades } from './quads.ts'
import { DENTS, FLYERS, look } from './shade.ts'
import { actor, BALL, type Actor } from './troupe.ts'

export const LIFT = 0.62
/** Seconds that a clay ball needs to the bench. */
const FLY = 0.85
/** Height of the body in the frames after a landing. */
const SQUASH = [0.66, 1.1, 0.92, 1.03, 1]
type Puppet = Actor & {
  id: number; cell: Cell; base: Vector3; /** How it rests: turn, tilt and size. */ turn: number; tilt: [number, number]; full: number; /** A track or an act moves it now. */ led: boolean; held: boolean; drag: Vector3 | null
  landed: number; hard: number; shaken: number; worried: boolean; speed: [number, number]; rest: number
}
type Ball = Actor & { seatNo: number; n: number; done: boolean; /** The piece that grows out of it again. */ back: number | null; gone: boolean }
/** Turns a piece around its middle and not around its base. */
const euler = new Euler(0, 0, 0, 'YXZ'), up = new Vector3()
function aroundMiddle(p: Actor, tall: number) { up.set(0, tall / 2, 0).applyEuler(euler.set(p.lean[0], p.yaw, p.lean[1])); p.pos.x -= up.x; p.pos.y += tall / 2 - up.y; p.pos.z -= up.z }
const shortWay = (a: number, b: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a))
/** A kind that lies face down and is turned over. */
const turnsOver = (a: string, b: string) => a !== b && (a === 'back' || b === 'back')
type Crumb = Actor & { way: Vector3; born: number; life: number }
type Dent = { x: number; z: number; r: number; power: number; now: number; age: number }

export class Cast {
  puppets = new Map<number, Puppet>(); balls: Ball[] = []; line = new Line(); dents: Dent[] = []
  crumbs: Crumb[] = []; private party: { from: number; who: Set<number>; dance: Dance; tower: Map<number, { place: number; high: number; off: [number, number] }> } | null = null
  time = 0; captures = 0; sound: (cue: Cue) => void = () => {}
  /** Where the camera leans to, and how much. */ focus = new Vector3(); push = 0; shake = 0
  /** Cells whose top piece shines, in place of a ring. */ lit = new Set<Cell>(); /** They move up and down, because the player has waited for long. */ beat = false
  private ground: Ground; private flip: () => boolean; private calm: () => boolean; private tick = -1
  constructor(ground: Ground, flip: () => boolean, calm: () => boolean) { this.ground = ground; this.flip = flip; this.calm = calm }

  /** What lies where after everything that was asked for so far, and how each piece will rest. */
  private swap: { key: string; until: number } | null = null; private now = new Map<number, Piece>(); private plan = new Map<number, Pose>()
  at(cell: Cell, out = new Vector3()) { this.ground.at(cell, out); if (this.flip() && !this.ground.standing) { out.x *= -1; out.z *= -1 } return out }
  private pose(p: Piece) { return poseOf(this.ground, p, [...this.now.values()], this.flip()) }
  private seat(p: Piece): Seat { return p.seat ?? this.ground.owner?.(p) ?? 0 }
  private same(a: Pose, b: Pose) { return a.pos.distanceToSquared(b.pos) < 1e-4 && Math.abs(shortWay(a.yaw, b.yaw) - a.yaw) < 0.01 && Math.abs(a.size - b.size) < 0.005 && Math.abs(a.lean[0] - b.lean[0]) + Math.abs(a.lean[1] - b.lean[1]) < 0.01 }
  private settle(p: Puppet, o: Pose) { p.base.copy(o.pos); p.turn = o.yaw; p.tilt = [...o.lean]; p.full = o.size }
  private pan(x: number) { return clamp(x / 6, -1, 1) }
  on(cell: Cell) { let best: Puppet | undefined; for (const p of this.puppets.values()) if (p.cell === cell && (!best || p.base.y > best.base.y)) best = p; return best }

  private make(p: Piece): Puppet {
    const a = actor(p.kind, this.seat(p), p.id * 1.37 + 2) as Puppet, o = this.pose(p); this.plan.set(p.id, o)
    Object.assign(a, { id: p.id, cell: p.cell, base: new Vector3(), led: false, held: false, drag: null, landed: -9, hard: 0, shaken: -9, worried: false, speed: [0, 0], rest: 0 }); this.settle(a, o); a.pos.copy(a.base); a.yaw = a.turn; a.lean = [...a.tilt]; a.size = a.full
    this.puppets.set(p.id, a); return a
  }
  private grow(a: Puppet, after: number, length: number) { a.size = 0.01; a.led = true; this.line.add(after, length, { run: (k) => { a.size = Math.max(0.01, a.full * easeInOut(k)) }, end: () => { a.size = a.full; a.led = false; this.land(a, 0.3) } }) }
  private count() {
    if (!this.ground.tally) return
    const n = new Map<Cell, number>(); for (const p of this.puppets.values()) if (!p.led) n.set(p.cell, (n.get(p.cell) ?? 0) + 1); this.ground.tally(n)
  }

  /** Puts everything where the rules say. `quick`: without travel, for a new match or a turned board. */
  sync(pieces: Piece[], quick: boolean, bench: boolean) {
    // Another position, such as the next task of a lesson: the old pieces leave before the new ones come.
    const key = JSON.stringify(pieces), swap = !quick && this.puppets.size > 0 && pieces.length > 0 && !pieces.some((p) => this.puppets.has(p.id)); if (!quick && this.swap && this.swap.key === key && this.time < this.swap.until) return
    this.swap = swap ? { key, until: this.time + 0.5 } : null
    if (quick) { this.party = null; this.crumbs = [] }
    this.line.clear(); this.now = new Map(pieces.map((p) => [p.id, p])); this.plan.clear()
    const left = new Set(this.puppets.keys()); let loud = true
    for (const p of pieces) {
      left.delete(p.id); const old = this.puppets.get(p.id)
      if (!old) { const a = this.make(p); if (!quick) this.grow(a, swap ? 0.26 : 0, 0.2); continue }
      const to = this.pose(p), before: Pose = { pos: old.base, yaw: old.turn, lean: old.tilt, size: old.full, still: false }, moved = !this.same(before, to), other = old.cell !== p.cell, over = !quick && turnsOver(old.kind, p.kind); this.plan.set(p.id, to)
      old.led = false; old.shown = true; old.glow = 0; if (!over) old.kind = p.kind; old.seat = this.seat(p); old.cell = p.cell; old.flat = 1; old.size = old.full; old.lean = [...old.tilt]; this.settle(old, to)
      if (quick) { old.pos.copy(to.pos); old.yaw = to.yaw; old.lean = [...to.lean]; old.size = to.size } else if (moved) { this.travel(old, to, 'step', 0, 0.28, 0.34, !other || !loud); loud &&= !other }
      if (over) this.over(old, p.kind, old.seat, moved ? 0.28 : 0, 0.35)
    }
    for (const id of left) { const p = this.puppets.get(id)!; if (!swap) { this.puppets.delete(id); continue } const size = p.size; p.led = true; p.held = false; this.line.add(0, 0.22, { run: (k) => { p.size = Math.max(0.01, size * (1 - easeInOut(k))) }, end: () => { this.puppets.delete(id) } }) }
    this.count()
    // The bench shows what is missing from a full side.
    for (const seat of [0, 1, 2, 3] as Seat[]) {
      const alive = pieces.filter((p) => p.seat === seat).length, want = bench && alive ? Math.max(0, this.ground.full - alive) : bench ? this.balls.filter((b) => b.seat === seat).length : 0, mine = this.balls.filter((b) => b.seat === seat)
      for (let i = mine.length; i < want; i++) { const b = this.ball(seat, i); this.ground.rest(seat, i, b.pos); b.pos.y += BALL; b.done = true; this.balls.push(b) }
      if (mine.length > want) { const keep = new Set(mine.slice(0, want)); this.balls = this.balls.filter((b) => b.seat !== seat || keep.has(b)) }
    }
  }
  private ball(seat: Seat, n: number): Ball { const b = actor('_ball', seat, n * 2.3 + seat * 5) as Ball; b.dim = 2; b.seatNo = seat; b.n = n; b.done = false; b.back = null; b.gone = false; b.yaw = n * 1.9; b.lean = [n * 0.8, n * 1.3]; return b }

  hold(id: number | null) {
    for (const p of this.puppets.values()) {
      const want = p.id === id; if (want === p.held) continue
      p.held = want; p.rest = this.time; if (want) this.sound({ cue: 'lift', pan: this.pan(p.pos.x) }); else p.drag = null
    }
  }
  refuse(cell: Cell) { const p = this.on(cell); if (p) p.shaken = this.time; this.sound({ cue: 'refuse', pan: p ? this.pan(p.pos.x) : 0 }) }
  worry(cells: Cell[]) { for (const p of this.puppets.values()) p.worried = cells.includes(p.cell) }

  /** A contact with the board: squash, sound, and a pressed mark. */
  land(p: Puppet, hard: number, cue: 'land' | 'putBack' | 'drop' = 'land') {
    hard *= this.ground.pieces.body(p.kind).weight ?? 1; p.landed = this.time; p.hard = hard; p.pos.y = p.base.y; this.sound({ cue, weight: p.kind === 'king' ? Math.min(1, hard + 0.25) : hard, pan: this.pan(p.pos.x) })
    if (cue !== 'putBack') { this.press(p, 0.55 + 0.45 * hard); this.count() }
    if (!this.calm()) this.shake = Math.max(this.shake, hard * 0.3)
  }
  private press(p: Puppet, power: number) {
    // Only the board itself can be pressed.
    if (p.base.y > 0.05) return
    const { x, z } = p.base, r = this.ground.pieces.body(p.kind).radius * p.full
    const old = this.dents.findIndex((d) => Math.hypot(d.x - x, d.z - z) < 0.2); if (old >= 0) this.dents.splice(old, 1)
    this.dents.push({ x, z, r, power, now: power * 0.3, age: 0 }); if (this.dents.length > DENTS) this.dents.shift()
  }
  /** The winners dance, and crumbs of clay fly. Takes about 1.5 seconds. A loss stays calm. */
  cheer(winners: Seat[], dance: Dance = 'hop') {
    const who = [...this.puppets.values()].filter((p) => { const seat = this.now.get(p.id)?.seat; return !p.kind.startsWith('dice') && (seat === null || seat === undefined || winners.includes(seat)) }); if (!who.length) return
    this.party = { from: this.time, who: new Set(who.map((p) => p.id)), dance, tower: new Map() }; if (this.calm()) return
    if (dance === 'tower' && !this.ground.standing) {
      // On the one nearest to the middle of all, up to five high and never out of the picture.
      const x = who.reduce((s, p) => s + p.base.x, 0) / who.length, z = who.reduce((s, p) => s + p.base.z, 0) / who.length, tall = (p: Puppet) => this.ground.pieces.body(p.kind).height * p.full
      const foot = [...who].sort((a, b) => Math.hypot(a.base.x - x, a.base.z - z) - Math.hypot(b.base.x - x, b.base.z - z))[0]; let high = tall(foot), n = 0
      for (const p of [...who].sort((a, b) => a.base.distanceTo(foot.base) - b.base.distanceTo(foot.base)).slice(0, 5)) { if (n && high > 2.5) break; this.party.tower.set(p.id, { place: n++, high: p === foot ? 0 : foot.base.y + high - p.base.y, off: [foot.base.x - p.base.x, foot.base.z - p.base.z] }); if (p !== foot) high += tall(p) }
    }
    for (let i = 0; i < 40; i++) {
      const r = (k: number) => { const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }, p = who[i % who.length], seat = winners[i % winners.length] ?? 0, c = actor('_crumb', seat, i * 0.7) as Crumb; c.dim = 2
      c.pos.copy(p.base); c.pos.y += this.ground.pieces.body(p.kind).height; if (this.ground.standing) c.pos.z = this.ground.standing.z + 0.2
      c.way = new Vector3((r(1) - 0.5) * 3, 3.2 + r(2) * 2.6, (r(3) - 0.5) * 3); c.born = this.time + r(4) * 0.55; c.life = 0.9 + r(5) * 0.35; c.size = 0.01; this.crumbs.push(c)
    }
  }
  /** The dance of a winner now. `tower`: the nearest winners jump onto the one in the middle and back again. Everything ends where it began. */
  private danced(p: Puppet): { rise: number; flat: number; turn: number; off: [number, number] } | null {
    const g = this.party, still = { rise: 0, flat: 1, turn: 0, off: [0, 0] as [number, number] }; if (!g?.who.has(p.id) || this.calm()) return null
    const upright = !!this.ground.standing, low = upright ? 0.17 : 1, time = this.time - g.from, side = clamp((p.base.x + 5) / 10), arc = (k: number) => (k <= 0 || k >= 1 ? 0 : 4 * k * (1 - k))
    const step = g.tower.get(p.id)
    if (g.dance === 'tower' && g.tower.size > 1 && step === undefined) return still
    if (g.dance === 'tower' && step !== undefined && g.tower.size > 1) {
      if (!step.place) return { ...still, flat: time > 0.35 && time < 1.25 ? 1 - 0.05 * Math.abs(Math.sin(held12(time) * 14)) : 1 }
      const go = clamp((time - 0.12 * (step.place - 1)) / 0.38), back = clamp((time - 1.05 - 0.07 * (g.tower.size - 1 - step.place)) / 0.36), k = easeInOut(go) * (1 - easeInOut(back)), sway = go >= 1 && back <= 0 ? Math.sin(held12(time) * 11) * 0.03 * step.place : 0
      return { rise: step.high * k + 0.5 * (arc(go) + arc(back)), flat: 1, turn: 0, off: [step.off[0] * k + sway, step.off[1] * k] }
    }
    // One high crest runs through all of them, like people on the stands. Then it runs back.
    if (g.dance === 'wave' || g.dance === 'tower') { const k = (time - side * 0.5) / 0.42, l = (time - 0.72 - (1 - side) * 0.5) / 0.42, high = arc(k) + arc(l) * 0.8; return { rise: 0.72 * low * high, flat: 1 + 0.12 * high, turn: 0, off: [0, 0] } }
    if (g.dance === 'spin') { const k = clamp((time - Math.hypot(p.base.x, p.base.z) * 0.06) / 0.95); return { rise: 0.6 * low * arc(k), flat: k > 0 && k < 1 ? 1.05 : 1, turn: easeInOut(k) * Math.PI * 2, off: [0, 0] } }
    const t = time - side * 0.45; if (t < 0 || t > 1.05) return still
    const k = (t / 0.35) % 1, n = Math.floor(t / 0.35)
    return { rise: 0.42 * low * (1 - n * 0.25) * arc(k), flat: held12(k * 0.35) < 0.05 && n ? 0.84 : 1.05, turn: 0, off: [0, 0] }
  }
  /** A turn has passed: the marks get a little weaker. */
  age() { for (const d of this.dents) d.age++ }

  /** `quiet`: makes room for others, without sound or a landing. */
  private travel(p: Puppet, to: Pose, how: How, after: number, length: number, high: number, quiet = false, begin?: () => void) {
    const from = new Vector3(); let turn = 0, tilt: [number, number] = [0, 0], size = 1, falls = false
    this.line.add(after, length, {
      begin: () => {
        begin?.(); from.copy(p.pos); turn = p.yaw; tilt = [...p.lean]; size = p.size; this.settle(p, to); p.led = true; p.held = false; p.drag = null; falls = how === 'drop' && from.y > to.pos.y + 0.3
        if (!quiet && (how === 'jump' || how === 'slide')) this.sound({ cue: how, pan: this.pan(p.pos.x) }); else if (!quiet && !falls && p.pos.y < p.base.y + 0.2) this.sound({ cue: 'lift', pan: this.pan(p.pos.x) })
        this.count()
      },
      run: (k) => {
        const go = easeInOut(clamp(k / 0.9)), arc = Math.sin(Math.PI * clamp(k)) ** 0.8, fall = k > 0.62 ? ((k - 0.62) / 0.38) ** 2 : 0, t = to.pos
        p.pos.x = from.x + (t.x - from.x) * go; p.pos.z = from.z + (t.z - from.z) * go
        p.pos.y = falls ? from.y + (t.y - from.y) * k * k : (from.y > t.y ? t.y + (from.y - t.y) * (1 - fall) * (1 - k * 0.4) : from.y + (t.y - from.y) * go) + high * arc
        const q = held12(k * length + 1e-3) / length, swing = quiet || falls ? 0 : Math.sin(q * Math.PI * 2) * (how === 'jump' ? 0.3 : 0.16)
        p.yaw = turn + (shortWay(turn, to.yaw) - turn) * go; p.size = size + (to.size - size) * go
        p.lean[0] = tilt[0] + (to.lean[0] - tilt[0]) * go + (t.z > from.z ? 1 : -1) * swing * Math.min(Math.abs(t.z - from.z), 1); p.lean[1] = tilt[1] + (to.lean[1] - tilt[1]) * go + (t.x > from.x ? -1 : 1) * swing * Math.min(Math.abs(t.x - from.x), 1)
        p.flat = how === 'jump' ? 1 + 0.1 * Math.sin(q * Math.PI) : 1
      },
      end: () => { p.pos.copy(to.pos); p.led = false; p.yaw = to.yaw; p.lean = [...to.lean]; p.size = to.size; p.flat = 1; if (quiet) this.count(); else if (how === 'slide') { this.press(p, 0.5); this.count() } else this.land(p, how === 'jump' ? 1 : how === 'drop' ? 0.9 : 0.6, how === 'drop' ? 'drop' : 'land') },
    })
  }
  /** Turned over in the air, around its long axis (z of the piece). The other side is another kind or seat. */
  private over(p: Puppet, kind: string, seat: Seat, after: number, length: number) {
    const b = this.ground.pieces.body(kind), high = 0.35 + b.radius
    this.line.add(after, length, {
      begin: () => { p.led = true; this.sound({ cue: 'flip', weight: b.weight, pan: this.pan(p.pos.x) }) },
      run: (k) => { const q = clamp(held12(k * length + 1e-3) / length), half = q >= 0.5; if (half) { p.kind = kind; p.seat = seat } p.pos.copy(p.base); p.pos.y += high * Math.sin(Math.PI * k); p.yaw = p.turn; p.lean = [p.tilt[0], p.tilt[1] + Math.PI * (half ? q - 1 : q)]; aroundMiddle(p, b.height) },
      end: () => { p.kind = kind; p.seat = seat; p.pos.copy(p.base); p.lean = [...p.tilt]; p.led = false; this.land(p, 0.4) },
    })
  }
  /** Thrown, two bounces, and it rests with the new face on top. */
  private throwDice(p: Puppet, kind: string, after: number, length: number) {
    const tall = this.ground.pieces.body(kind).height, hops = [[0, 0.5, 1.3], [0.5, 0.8, 0.5], [0.8, 1, 0.16]], side = p.id % 2 ? 1 : -1; let hit = 0
    this.line.add(after, length, {
      begin: () => { p.led = true; p.held = false; this.sound({ cue: 'dice', pan: this.pan(p.pos.x) }) },
      run: (k) => {
        const i = Math.max(0, hops.findIndex((h) => k <= h[1])), [a, b, high] = hops[i], f = (k - a) / (b - a), left = 1 - easeOut(held12(k * length + 1e-3) / length)
        // The face changes while it spins, so that nobody sees it.
        if (k > 0.14) p.kind = kind
        p.pos.copy(p.base); p.pos.y += high * 4 * f * (1 - f); p.pos.x += side * 0.5 * Math.sin(Math.PI * k); p.pos.z -= 0.3 * Math.sin(Math.PI * k)
        p.yaw = p.turn + left * 2; p.lean = [p.tilt[0] + left * Math.PI * 4, p.tilt[1] + left * Math.PI * 2 * side]; aroundMiddle(p, tall)
        if (i > hit) { hit = i; this.sound({ cue: 'land', weight: 0.5, pan: this.pan(p.pos.x) }) }
      },
      end: () => { p.kind = kind; p.pos.copy(p.base); p.yaw = p.turn; p.lean = [...p.tilt]; p.led = false; this.land(p, 0.4) },
    })
  }
  /** Cleared away after a round: hops to the side and is gone. Nobody captured it. */
  private tidy(p: Puppet, after: number, n: number) {
    const from = new Vector3(), to = this.ground.rest(p.seat, n, new Vector3())
    this.line.add(after, 0.4, { begin: () => { from.copy(p.pos); p.led = true; if (n % 3 === 0) this.sound({ cue: 'lift', weight: 0.4, pan: this.pan(p.pos.x) }) }, run: (k) => { p.pos.lerpVectors(from, to, easeInOut(k)); p.pos.y += 0.8 * Math.sin(Math.PI * k); p.size = p.full * Math.max(0.01, 1 - k ** 3) }, end: () => { this.puppets.delete(p.id); this.count() } })
  }
  /** Squashes into a ball of kneaded clay, which hops over the others to its bench. */
  private take(p: Puppet, after: number, quick: boolean, home?: Vector3) {
    const seat = p.seat, flatten = quick ? 0.1 : 0.2, fly = quick ? 0.4 : FLY
    this.line.add(after, flatten, {
      begin: () => { p.led = true; this.captures++; this.focus.copy(p.pos); this.push = this.calm() ? 0 : 1; this.sound({ cue: 'squash', weight: p.kind === 'king' ? 1 : 0.7, pan: this.pan(p.pos.x) }); if (!this.calm()) this.shake = 0.5 },
      run: (k) => { const q = held12(k * flatten * 1.001) / flatten; p.flat = Math.max(0.42, 0.7 - 0.6 * q) },
      end: () => {
        this.puppets.delete(p.id); this.count()
        const b = this.ball(seat, this.balls.filter((x) => x.seat === seat && x.back === null).length), start = p.pos.clone(); start.y += BALL; const goal = home?.clone() ?? this.ground.rest(seat, b.n, new Vector3()); goal.y += BALL; if (home) b.back = p.id; b.pos.copy(start); this.balls.push(b)
        // Not on the shared line: the next turn does not wait for the ball.
        const born = this.time, hops = Math.max(2, Math.round(start.distanceTo(goal) / 2.6)); let last = 0
        this.rolls.push(() => {
          if (b.gone) return false
          const k = clamp((this.time - born) / fly), part = k * hops, i = Math.floor(part), f = part - i, high = (i === 0 ? 1.15 : 0.95 / i) * (i === hops - 1 && hops > 1 ? 0.7 : 1)
          b.size = k < 0.12 ? 0.75 + 0.5 * held12(k * 8) : 1; b.pos.lerpVectors(start, goal, k); b.pos.y = start.y + (goal.y - start.y) * k + high * 4 * f * (1 - f)
          b.lean[1] = -(b.pos.x - start.x) / BALL * 0.55; b.lean[0] = (b.pos.z - start.z) / BALL * 0.55; b.flat = f < 0.12 && i > 0 ? 0.82 : 1
          if (i > last && i < hops) { last = i; this.sound({ cue: 'roll', weight: 0.5 / i, pan: this.pan(b.pos.x) }) }
          if (k < 1) return true
          b.pos.copy(goal); b.flat = 1; b.done = true; this.sound({ cue: 'roll', weight: 0.3, pan: this.pan(goal.x) }); return false
        })
      },
    })
  }
  private rolls: (() => boolean)[] = []

  /** Plays the events of one move and calls `done` when the board rests. */
  play(steps: Step[], done: () => void, extra: { line?: (cells: Cell[]) => void } = {}) {
    // A late start, when a line is still running, waits for its end.
    let t = this.line.tracks.reduce((m, x) => Math.max(m, x.from + x.length - this.line.now), 0), last = t
    const quick = this.captures >= 5, beats = [...new Set(steps.map((s) => s.beat))].sort((a, b) => a - b), g = this.ground, free = new Map<number, number>(), tidied = [0, 0, 0, 0], balls = new Map<number, number>()
    for (const beat of beats) {
      const now = steps.filter((s) => s.beat === beat), later = steps.filter((s) => s.beat > beat), moving = new Set<number>(), fixed = new Set<number>(); let long = 0
      const takes = (after: number, length: number, next = length) => { long = Math.max(long, next); last = Math.max(last, after + length) }
      // First the new state of the board, so that every pose can look at all pieces.
      for (const s of now) {
        if (s.do === 'capture') this.now.delete(s.id)
        else if (s.do === 'add') this.now.set(s.piece.id, s.piece)
        else if (s.do === 'move') { const p = this.now.get(s.id); moving.add(s.id); if (p) { let n = 0; if (g.pose) for (const o of this.now.values()) if (o !== p && o.cell === s.to) n++; this.now.set(s.id, { ...p, cell: s.to, stack: n }) } }
        else if (s.do === 'become') { const p = this.now.get(s.id); if (p) this.now.set(s.id, { ...p, kind: s.kind, seat: s.seat ?? p.seat }) }
      }
      const dice = now.some((s) => s.do === 'dice') ? [...this.puppets.values()].find((p) => p.kind.startsWith('dice')) : undefined
      let arrive = 0
      for (const s of now) {
        if (s.do !== 'move') continue
        const p = this.puppets.get(s.id), piece = this.now.get(s.id); if (!p || !piece) continue
        const to = this.pose(piece), from = this.plan.get(s.id)?.pos ?? p.pos, far = Math.hypot(to.pos.x - from.x, to.pos.z - from.z), down = from.y - to.pos.y, falls = s.how === 'drop' && down > 0.3, pace = g.pace?.[s.how]
        const d = pace?.long ?? (s.how === 'jump' ? (quick ? 0.34 : 0.46) : falls ? 0.14 + 0.16 * Math.sqrt(down) : s.how === 'drop' ? 0.45 : 0.3 + 0.035 * far), high = pace?.high ?? (s.how === 'jump' ? 1.05 : s.how === 'slide' ? 0 : s.how === 'drop' ? 1 : 0.34)
        // Beats may overlap, but one piece makes one way at a time.
        const at = Math.max(t, free.get(s.id) ?? 0), face = now.find((x) => x.do === 'become' && x.id === s.id && x.seat === undefined); this.plan.set(s.id, to); free.set(s.id, at + d)
        this.travel(p, to, s.how, at, d, high, false, () => { p.cell = s.to; p.seat = this.seat(piece); if (face?.do === 'become') p.kind = face.kind }); if (face) fixed.add(s.id)
        takes(at, d, pace ? at - t + pace.next : at - t + d + 0.04); arrive = Math.max(arrive, at + d)
        if (falls && g.standing) { const hop = Math.min(0.05 * down, 0.3); this.line.add(at + d, 0.17, { begin: () => { p.led = true }, run: (k) => { p.pos.y = p.base.y + hop * 4 * k * (1 - k) }, end: () => { p.led = false; p.pos.y = p.base.y } }); takes(at + d, 0.17, d + 0.2) }
      }
      for (const s of now) {
        if (s.do === 'capture') {
          const p = this.puppets.get(s.id); if (!p) continue
          if (s.by === undefined) { const n = tidied[p.seat]++; this.tidy(p, t + n * 0.03, n); takes(t, 0.4 + n * 0.03) ; continue }
          // The one that takes its place presses it flat as it arrives.
          const at = moving.has(s.by) ? Math.max(t, arrive - 0.1) : t, again = later.find((x) => x.do === 'add' && x.piece.id === s.id)
          const home = again?.do === 'add' ? poseOf(g, again.piece, [...this.now.values(), again.piece], this.flip()).pos : undefined; if (home) balls.set(s.id, at + (quick ? 0.5 : 0.2 + FLY))
          this.take(p, at, quick, home); takes(at, quick ? 0.1 : 0.2, at - t + (quick ? 0.12 : 0.26))
        } else if (s.do === 'become') {
          const p = this.puppets.get(s.id); if (!p || fixed.has(s.id) || p === dice) continue
          const at = Math.max(t, free.get(s.id) ?? 0), seat = s.seat ?? p.seat
          if (turnsOver(p.kind, s.kind) || (s.seat !== undefined && s.seat !== p.seat && s.kind === p.kind)) { const d = s.seat === undefined ? 0.35 : 0.5; this.over(p, s.kind, seat, at, d); takes(at, d, at - t + d); continue }
          if (s.kind === p.kind) continue
          this.line.add(at, 0.42, { begin: () => { p.led = true }, run: (k) => { const q = held12(k * 0.42) / 0.42; p.pos.y = p.base.y + 0.5 * Math.sin(Math.PI * k); p.yaw = p.turn + (q < 0.5 ? q * 2 : 0) * 1.2; p.flat = 1 + 0.18 * Math.sin(Math.PI * q); if (k > 0.45) { p.kind = s.kind; p.seat = seat } p.glow = Math.sin(Math.PI * k) * 0.7 }, end: () => { p.kind = s.kind; p.seat = seat; p.led = false; p.glow = 0; p.flat = 1; p.yaw = p.turn; this.sound({ cue: 'crown', pan: this.pan(p.pos.x) }); this.land(p, 0.8) } }); takes(at, 0.42, at - t + 0.5)
        } else if (s.do === 'add') {
          const piece = s.piece, at = Math.max(t, balls.get(piece.id) ?? 0), grows = balls.has(piece.id) || later.some((x) => x.do === 'move' && x.id === piece.id), d = grows ? 0.2 : 0.33; this.plan.set(piece.id, this.pose(piece)); moving.add(piece.id)
          // Made now, so that the next beats can move it, and seen when its time comes.
          let a = balls.has(piece.id) ? undefined : this.make(piece); if (a) { a.led = true; a.shown = false }
          this.line.add(at, 0.001, { end: () => { for (const b of this.balls) if (b.back === piece.id) b.gone = true; this.balls = this.balls.filter((b) => !b.gone); a ??= this.make(piece); a.shown = true; if (grows) this.grow(a, 0, 0.16); else { a.pos.y += 1.4; this.travel(a, this.plan.get(piece.id)!, 'drop', 0, 0.3, 0) } } }); takes(at, d, at - t + d)
        } else if (s.do === 'line') { const cells = s.cells; this.line.add(t, 0.5, { begin: () => extra.line?.(cells) }); takes(t, 0.5) }
        else if (s.do === 'dice') { if (dice) { const kind = `dice${s.value}`, piece = this.now.get(dice.id); if (piece) this.now.set(dice.id, { ...piece, kind }); this.throwDice(dice, kind, t, 0.75); takes(t, 0.75, 0.9) } else { this.line.add(t, 0.6, { begin: () => this.sound({ cue: 'dice' }) }); takes(t, 0.6) } }
        else if (s.do === 'pass') takes(t, 0.25)
      }
      // The others make room.
      if (g.pose) for (const piece of this.now.values()) {
        if (moving.has(piece.id)) continue
        const p = this.puppets.get(piece.id), old = this.plan.get(piece.id); if (!p || !old) continue
        const to = this.pose(piece); if (this.same(old, to)) continue
        const at = Math.max(t, free.get(piece.id) ?? 0); this.plan.set(piece.id, to); free.set(piece.id, at + 0.28); this.travel(p, to, 'slide', at, 0.28, 0.06, true); takes(at, 0.28, at - t + 0.28)
      }
      t += long
    }
    this.line.add(Math.max(t, last), 0.001, { end: done })
  }
  /** A tap during a capture: everything that runs is finished quickly. */
  rush() { if (this.line.busy) this.line.speed = 7 }
  get moving() { return this.line.busy || this.rolls.length > 0 || this.awake }
  private awake = false

  step(dt: number, acting: (p: Puppet, time: number) => boolean) {
    this.time += dt; this.line.step(dt); this.rolls = this.rolls.filter((r) => r())
    const tick = Math.floor(this.time * 12), pose = tick !== this.tick; this.tick = tick; let awake = false
    for (const p of this.puppets.values()) {
      if (acting(p, this.time)) { awake = true; continue }
      const shine = this.lit.size > 0 && !p.led && !p.held && this.lit.has(p.cell) && this.on(p.cell) === p ? (this.beat && !this.calm() ? 0.02 + 0.16 * Math.abs(Math.sin(this.time * 3)) : 0.1) : 0
      const dance = this.party ? this.danced(p) : null
      p.off = dance?.off ?? [0, 0]; if (dance?.rise) { p.rise = dance.rise; awake = true } else if (p.rise !== shine) { p.rise = Math.abs(p.rise - shine) < 0.002 ? shine : toward(p.rise, shine, 14, dt); if (!p.led) p.glow = p.rise * 2.5; awake = true }
      const since = held12(this.time - p.landed), frame = Math.round(since * 12)
      if (!p.led) {
        const goal = p.held ? p.drag ?? p.base : p.base, x0 = p.pos.x, z0 = p.pos.z, k = p.drag ? 24 : 18
        p.pos.x = toward(p.pos.x, goal.x, k, dt); p.pos.z = toward(p.pos.z, goal.z, k, dt)
        const high = this.ground.lift ?? LIFT; if (p.held) { p.pos.y = toward(p.pos.y, p.base.y + high, 34, dt); p.speed = [toward(p.speed[0], (p.pos.x - x0) / Math.max(dt, 1e-3), 14, dt), toward(p.speed[1], (p.pos.z - z0) / Math.max(dt, 1e-3), 14, dt)]; awake ||= !!p.drag || Math.abs(p.pos.y - p.base.y - high) > 0.002 || Math.hypot(...p.speed) > 0.02
          if (pose) p.lean = [0.15 + clamp(p.speed[1] * 0.055, -0.45, 0.45), -0.07 - clamp(p.speed[0] * 0.055, -0.45, 0.45)] }
        else if (p.pos.y > p.base.y + 0.001) { p.pos.y -= Math.min(p.pos.y - p.base.y, dt * (2.2 + 9 * (this.time - p.rest))); awake = true; if (pose) p.lean = [(p.lean[0] + p.tilt[0]) / 2, (p.lean[1] + p.tilt[1]) / 2]; if (p.pos.y <= p.base.y + 0.001) { p.lean = [...p.tilt]; this.land(p, 0.3, 'putBack') } }
        else { p.pos.y = p.base.y; if (Math.hypot(p.pos.x - goal.x, p.pos.z - goal.z) > 0.002) awake = true; else { p.pos.x = goal.x; p.pos.z = goal.z } }
        p.flat = frame < SQUASH.length ? 1 + (SQUASH[frame] - 1) * (0.45 + 0.55 * p.hard) : dance?.flat ?? 1; if (frame <= SQUASH.length) awake = true
        const shook = held12(this.time - p.shaken); p.yaw = p.turn + (shook < 0.5 ? Math.sin(shook * 12 * 2.1) * 0.34 * (1 - shook * 2) : 0) + (p.worried ? Math.sin(tick * 2.4) * 0.05 : 0) + (dance?.turn ?? 0); if (shook < 0.6) awake = true
      }
    }
    for (const d of this.dents) { const goal = d.power * clamp(1 - d.age / 6.5); if (Math.abs(d.now - goal) > 0.004) { d.now = toward(d.now, goal, d.age ? 3 : 16, dt); awake = true } else d.now = goal }
    if (this.party) { awake = true; if (this.time - this.party.from > 1.9) this.party = null }
    for (const c of this.crumbs) {
      const t = this.time - c.born; if (t < 0) continue
      const low = this.ground.under(c.pos.x, c.pos.z) + 0.04; c.pos.addScaledVector(c.way, dt); c.way.y -= 11 * dt; if (c.pos.y < low && c.way.y < 0) { c.pos.y = low; c.way.y *= -0.35; c.way.x *= 0.6; c.way.z *= 0.6 }
      c.lean = [t * 9 + c.seed, t * 7]; c.size = 0.5 * clamp(t * 12) * clamp((c.life - t) * 6)
    }
    if (this.crumbs.length) { awake = true; this.crumbs = this.crumbs.filter((c) => this.time - c.born < c.life) }
    this.dents = this.dents.filter((d) => d.now > 0.01 || d.age < 2)
    this.push = Math.max(0, this.push - dt * 1.3); this.shake = Math.max(0, this.shake - dt * 1.8); if (this.push || this.shake) awake = true
    this.awake = awake
  }

  *actors(): Iterable<Actor> { yield* this.puppets.values(); yield* this.balls; yield* this.crumbs }
  shade(shades: Shades) {
    let n = 0; for (const f of look.uFlyer.value) f.w = 0
    for (const p of this.puppets.values()) {
      if (!p.shown) continue
      const b = this.ground.pieces.body(p.kind), x = p.pos.x + p.off[0], z = p.pos.z + p.off[1], floor = this.ground.under(x, z); if (this.ground.standing && p.pos.y > floor + 0.3) continue
      const k = p.size / Math.sqrt(p.flat); shades.put(x, z, (b.shade ?? b.radius) * k, p.pos.y + p.rise - floor, b.height * p.size * p.flat, 1, floor, b.box && [b.box[0] * k, b.box[1] * k, p.yaw])
      if (p.pos.y > 0.12 && n < FLYERS) look.uFlyer.value[n++].set(p.pos.x, p.pos.y + b.height / 2, p.pos.z, b.radius * 1.05)
    }
    for (const b of this.balls) { const floor = this.ground.under(b.pos.x, b.pos.z); shades.put(b.pos.x, b.pos.z, BALL * 0.8, b.pos.y - BALL - floor, BALL * 1.6, 0.95, floor) }
    for (const m of this.ground.floors) (m.uniforms.uDent.value as { set(x: number, y: number, z: number, w: number): void }[]).forEach((v, i) => { const d = this.dents[i]; if (d) v.set(d.x, d.z, d.r, d.now); else v.set(0, -99, 0.4, 0) })
  }
}
export type { Puppet }
