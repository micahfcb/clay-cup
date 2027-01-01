/**
 * The pieces as actors: who stands where, lifting, dragging, landing, jumping, capturing, and the clay balls on the bench.
 * It reads the match and never changes it. Places are in the world, after turning the board.
 */
import { Vector3 } from 'three'
import type { Cell, Cue, Piece, Seat, Step } from '../contract.ts'
import { clamp, easeInOut, held12, Line, toward } from './clock.ts'
import type { Ground } from './ground.ts'
import type { Shades } from './quads.ts'
import { DENTS, FLYERS, look } from './shade.ts'
import { actor, BALL, type Actor } from './troupe.ts'

export const LIFT = 0.62
/** Height of the body in the frames after a landing. */
const SQUASH = [0.66, 1.1, 0.92, 1.03, 1]
type Puppet = Actor & {
  id: number; cell: Cell; base: Vector3; /** A track or an act moves it now. */ led: boolean; held: boolean; drag: Vector3 | null
  landed: number; hard: number; shaken: number; worried: boolean; speed: [number, number]; rest: number
}
type Ball = Actor & { seatNo: number; n: number; done: boolean }
type Dent = { x: number; z: number; r: number; power: number; now: number; age: number }

export class Cast {
  puppets = new Map<number, Puppet>(); balls: Ball[] = []; line = new Line(); dents: Dent[] = []
  time = 0; captures = 0; sound: (cue: Cue) => void = () => {}
  /** Where the camera leans to, and how much. */ focus = new Vector3(); push = 0; shake = 0
  private ground: Ground; private flip: () => boolean; private calm: () => boolean; private tick = -1
  constructor(ground: Ground, flip: () => boolean, calm: () => boolean) { this.ground = ground; this.flip = flip; this.calm = calm }

  at(cell: Cell, out = new Vector3()) { this.ground.at(cell, out); if (this.flip()) { out.x *= -1; out.z *= -1 } return out }
  private yaw(p: { seat: Seat; id: number }) { const g = this.ground.pieces; return (g.facing && (p.seat === 0) !== this.flip() ? Math.PI : 0) + Math.sin(p.id * 7.7) * g.careless }
  private pan(x: number) { return clamp(x / 6, -1, 1) }
  on(cell: Cell) { let best: Puppet | undefined; for (const p of this.puppets.values()) if (p.cell === cell && (!best || p.base.y > best.base.y)) best = p; return best }

  private make(p: Piece): Puppet {
    const a = actor(p.kind, p.seat ?? 0, p.id * 1.37 + 2) as Puppet
    Object.assign(a, { id: p.id, cell: p.cell, base: this.stand(p), led: false, held: false, drag: null, landed: -9, hard: 0, shaken: -9, worried: false, speed: [0, 0], rest: 0 }); a.pos.copy(a.base); a.yaw = this.yaw(a)
    this.puppets.set(p.id, a); return a
  }
  private stand(p: Piece) { const v = this.at(p.cell); v.y += (p.stack ?? 0) * this.ground.pieces.body(p.kind).height; return v }

  /** Puts everything where the rules say. `quick`: without travel, for a new match or a turned board. */
  sync(pieces: Piece[], quick: boolean, bench: boolean) {
    this.line.clear()
    const left = new Set(this.puppets.keys())
    for (const p of pieces) {
      left.delete(p.id); const old = this.puppets.get(p.id)
      if (!old) { const a = this.make(p); if (!quick) { a.size = 0.01; a.led = true; this.line.add(0, 0.2, { run: (k) => { a.size = Math.max(0.01, easeInOut(k)) }, end: () => { a.size = 1; a.led = false; this.land(a, 0.3) } }) } continue }
      const to = this.stand(p), moved = old.base.distanceToSquared(to) > 1e-4; old.led = false; old.kind = p.kind; if (p.seat !== null) old.seat = p.seat; old.cell = p.cell; old.base.copy(to); old.size = 1; old.lean = [0, 0]
      if (quick) { old.pos.copy(to); old.yaw = this.yaw(old) } else if (moved) this.travel(old, to, 'step', 0, 0.28)
    }
    for (const id of left) this.puppets.delete(id)
    // The bench shows what is missing from a full side.
    for (const seat of [0, 1, 2, 3] as Seat[]) {
      const alive = pieces.filter((p) => p.seat === seat).length, want = bench && alive ? Math.max(0, this.ground.full - alive) : bench ? this.balls.filter((b) => b.seat === seat).length : 0, mine = this.balls.filter((b) => b.seat === seat)
      for (let i = mine.length; i < want; i++) { const b = this.ball(seat, i); this.ground.rest(seat, i, b.pos); b.pos.y += BALL; b.done = true; this.balls.push(b) }
      if (mine.length > want) { const keep = new Set(mine.slice(0, want)); this.balls = this.balls.filter((b) => b.seat !== seat || keep.has(b)) }
    }
  }
  private ball(seat: Seat, n: number): Ball { const b = actor('_ball', seat, n * 2.3 + seat * 5) as Ball; b.seatNo = seat; b.n = n; b.done = false; b.yaw = n * 1.9; b.lean = [n * 0.8, n * 1.3]; return b }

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
    p.landed = this.time; p.hard = hard; p.pos.y = p.base.y; this.sound({ cue, weight: p.kind === 'king' ? Math.min(1, hard + 0.25) : hard, pan: this.pan(p.pos.x) })
    if (cue !== 'putBack') this.press(p.pos.x, p.pos.z, this.ground.pieces.body(p.kind).radius, 0.55 + 0.45 * hard)
    if (!this.calm()) this.shake = Math.max(this.shake, hard * 0.3)
  }
  private press(x: number, z: number, r: number, power: number) {
    const old = this.dents.findIndex((d) => Math.hypot(d.x - x, d.z - z) < 0.2); if (old >= 0) this.dents.splice(old, 1)
    this.dents.push({ x, z, r, power, now: power * 0.3, age: 0 }); if (this.dents.length > DENTS) this.dents.shift()
  }
  /** A turn has passed: the marks get a little weaker. */
  age() { for (const d of this.dents) d.age++ }

  private travel(p: Puppet, to: Vector3, how: 'step' | 'jump' | 'slide' | 'drop', after: number, length: number) {
    const from = new Vector3(), high = how === 'jump' ? 1.05 : how === 'slide' ? 0 : how === 'drop' ? 0 : 0.34
    this.line.add(after, length, {
      begin: () => { from.copy(p.pos); p.led = true; p.held = false; p.drag = null; if (how === 'jump' || how === 'slide') this.sound({ cue: how, pan: this.pan(p.pos.x) }); else if (p.pos.y < p.base.y + 0.2 && how === 'step') this.sound({ cue: 'lift', pan: this.pan(p.pos.x) }) },
      run: (k) => {
        const go = easeInOut(clamp(k / 0.9)), up = Math.sin(Math.PI * clamp(k)) ** 0.8, fall = k > 0.62 ? ((k - 0.62) / 0.38) ** 2 : 0
        p.pos.x = from.x + (to.x - from.x) * go; p.pos.z = from.z + (to.z - from.z) * go
        p.pos.y = how === 'drop' ? from.y + (to.y - from.y) * k * k : to.y + (from.y - to.y) * (1 - fall) * (1 - k * 0.4) + high * up
        const q = held12(k * length + 1e-3) / length, tilt = Math.sin(q * Math.PI * 2) * (how === 'jump' ? 0.3 : 0.16); p.lean[0] = (to.z > from.z ? 1 : -1) * tilt * Math.min(Math.abs(to.z - from.z), 1); p.lean[1] = (to.x > from.x ? -1 : 1) * tilt * Math.min(Math.abs(to.x - from.x), 1)
        p.flat = how === 'jump' ? 1 + 0.1 * Math.sin(q * Math.PI) : 1
      },
      end: () => { p.pos.copy(to); p.led = false; p.lean = [0, 0]; p.flat = 1; if (how === 'slide') this.press(to.x, to.z, this.ground.pieces.body(p.kind).radius, 0.5); else this.land(p, how === 'jump' ? 1 : how === 'drop' ? 0.9 : 0.6, how === 'drop' ? 'drop' : 'land') },
    })
  }
  /** Squashes into a ball of kneaded clay, which hops over the others to its bench. */
  private take(p: Puppet, after: number, quick: boolean) {
    const seat = p.seat, flatten = quick ? 0.1 : 0.2, fly = quick ? 0.4 : 0.85
    this.line.add(after, flatten, {
      begin: () => { p.led = true; this.captures++; this.focus.copy(p.pos); this.push = this.calm() ? 0 : 1; this.sound({ cue: 'squash', weight: p.kind === 'king' ? 1 : 0.7, pan: this.pan(p.pos.x) }); if (!this.calm()) this.shake = 0.5 },
      run: (k) => { const q = held12(k * flatten * 1.001) / flatten; p.flat = Math.max(0.42, 0.7 - 0.6 * q) },
      end: () => {
        this.puppets.delete(p.id)
        const b = this.ball(seat, this.balls.filter((x) => x.seat === seat).length), start = p.pos.clone().setY(BALL), goal = this.ground.rest(seat, b.n, new Vector3()); goal.y += BALL; b.pos.copy(start); this.balls.push(b)
        // Not on the shared line: the next turn does not wait for the ball.
        const born = this.time, hops = Math.max(2, Math.round(start.distanceTo(goal) / 2.6)); let last = 0
        this.rolls.push(() => {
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
    let t = this.line.tracks.reduce((m, x) => Math.max(m, x.from + x.length - this.line.now), 0)
    const quick = this.captures >= 5, beats = [...new Set(steps.map((s) => s.beat))].sort((a, b) => a - b), places = new Map<number, Vector3>()
    for (const beat of beats) {
      let long = 0
      for (const s of steps) {
        if (s.beat !== beat) continue
        if (s.do === 'move') {
          const p = this.puppets.get(s.id); if (!p) continue
          const to = this.at(s.to), from = places.get(s.id) ?? p.pos, far = Math.hypot(to.x - from.x, to.z - from.z), d = s.how === 'jump' ? (quick ? 0.34 : 0.46) : s.how === 'drop' ? 0.45 : 0.3 + 0.035 * far
          places.set(s.id, to); this.travel(p, to, s.how, t, d); this.line.add(t, d, { begin: () => { p.cell = s.to; p.base.copy(to) } }); long = Math.max(long, d + 0.04)
        } else if (s.do === 'capture') { const p = this.puppets.get(s.id); if (p) { this.take(p, t, quick); long = Math.max(long, quick ? 0.12 : 0.26) } }
        else if (s.do === 'become') {
          const p = this.puppets.get(s.id); if (!p) continue
          this.line.add(t, 0.42, { begin: () => { p.led = true }, run: (k) => { const q = held12(k * 0.42) / 0.42; p.pos.y = p.base.y + 0.5 * Math.sin(Math.PI * k); p.yaw = this.yaw(p) + (q < 0.5 ? q * 2 : 0) * 1.2; p.flat = 1 + 0.18 * Math.sin(Math.PI * q); if (k > 0.45) { p.kind = s.kind; if (s.seat !== undefined) p.seat = s.seat } p.glow = Math.sin(Math.PI * k) * 0.7 }, end: () => { p.kind = s.kind; p.led = false; p.glow = 0; p.yaw = this.yaw(p); this.sound({ cue: 'crown', pan: this.pan(p.pos.x) }); this.land(p, 0.8) } }); long = Math.max(long, 0.5)
        } else if (s.do === 'add') { const piece = s.piece; this.line.add(t, 0.01, { end: () => { const a = this.make(piece); a.pos.y += 1.4; this.travel(a, a.base.clone(), 'drop', 0, 0.22) } }); long = Math.max(long, 0.3) }
        else if (s.do === 'line') { const cells = s.cells; this.line.add(t, 0.5, { begin: () => extra.line?.(cells) }); long = Math.max(long, 0.5) }
        else if (s.do === 'dice') { this.line.add(t, 0.6, { begin: () => this.sound({ cue: 'dice' }) }); long = Math.max(long, 0.6) }
        else long = Math.max(long, 0.25)
      }
      t += long
    }
    this.line.add(t, 0.001, { end: done })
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
      const since = held12(this.time - p.landed), frame = Math.round(since * 12)
      if (!p.led) {
        const goal = p.held ? p.drag ?? p.base : p.base, x0 = p.pos.x, z0 = p.pos.z, k = p.drag ? 24 : 18
        p.pos.x = toward(p.pos.x, goal.x, k, dt); p.pos.z = toward(p.pos.z, goal.z, k, dt)
        if (p.held) { p.pos.y = toward(p.pos.y, p.base.y + LIFT, 34, dt); p.speed = [toward(p.speed[0], (p.pos.x - x0) / Math.max(dt, 1e-3), 14, dt), toward(p.speed[1], (p.pos.z - z0) / Math.max(dt, 1e-3), 14, dt)]; awake ||= !!p.drag || Math.abs(p.pos.y - p.base.y - LIFT) > 0.002 || Math.hypot(...p.speed) > 0.02
          if (pose) p.lean = [0.15 + clamp(p.speed[1] * 0.055, -0.45, 0.45), -0.07 - clamp(p.speed[0] * 0.055, -0.45, 0.45)] }
        else if (p.pos.y > p.base.y + 0.001) { p.pos.y -= Math.min(p.pos.y - p.base.y, dt * (2.2 + 9 * (this.time - p.rest))); awake = true; if (pose) p.lean = [p.lean[0] * 0.5, p.lean[1] * 0.5]; if (p.pos.y <= p.base.y + 0.001) { p.lean = [0, 0]; this.land(p, 0.3, 'putBack') } }
        else { p.pos.y = p.base.y; if (Math.hypot(p.pos.x - goal.x, p.pos.z - goal.z) > 0.002) awake = true; else { p.pos.x = goal.x; p.pos.z = goal.z } }
        p.flat = frame < SQUASH.length ? 1 + (SQUASH[frame] - 1) * (0.45 + 0.55 * p.hard) : 1; if (frame <= SQUASH.length) awake = true
        const shook = held12(this.time - p.shaken); p.yaw = this.yaw(p) + (shook < 0.5 ? Math.sin(shook * 12 * 2.1) * 0.34 * (1 - shook * 2) : 0) + (p.worried ? Math.sin(tick * 2.4) * 0.05 : 0); if (shook < 0.6) awake = true
      }
    }
    for (const d of this.dents) { const goal = d.power * clamp(1 - d.age / 6.5); if (Math.abs(d.now - goal) > 0.004) { d.now = toward(d.now, goal, d.age ? 3 : 16, dt); awake = true } else d.now = goal }
    this.dents = this.dents.filter((d) => d.now > 0.01 || d.age < 2)
    this.push = Math.max(0, this.push - dt * 1.3); this.shake = Math.max(0, this.shake - dt * 1.8); if (this.push || this.shake) awake = true
    this.awake = awake
  }

  *actors(): Iterable<Actor> { yield* this.puppets.values(); yield* this.balls }
  shade(shades: Shades) {
    let n = 0; for (const f of look.uFlyer.value) f.w = 0
    for (const p of this.puppets.values()) {
      if (!p.shown) continue
      const b = this.ground.pieces.body(p.kind), floor = this.ground.under(p.pos.x, p.pos.z), wide = b.radius * p.size / Math.sqrt(p.flat); shades.put(p.pos.x, p.pos.z, wide, p.pos.y - floor, b.height * p.flat, 1, floor)
      if (p.pos.y > 0.12 && n < FLYERS) look.uFlyer.value[n++].set(p.pos.x, p.pos.y + b.height / 2, p.pos.z, b.radius * 1.05)
    }
    for (const b of this.balls) { const floor = this.ground.under(b.pos.x, b.pos.z); shades.put(b.pos.x, b.pos.z, BALL * 0.8, b.pos.y - BALL - floor, BALL * 1.6, 0.95, floor) }
    for (const m of this.ground.floors) (m.uniforms.uDent.value as { set(x: number, y: number, z: number, w: number): void }[]).forEach((v, i) => { const d = this.dents[i]; if (d) v.set(d.x, d.z, d.r, d.now); else v.set(0, -99, 0.4, 0) })
  }
}
export type { Puppet }
