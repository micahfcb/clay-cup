/**
 * One match: turns, taps, undo, hints, help, lessons, warnings and saving. Screens, picture and sound listen to it.
 *
 * While `view.busy` is true, a picture plays and `view.pieces` still shows the board before it. The next view after
 * `done` shows the board after it.
 */
import type { Cell, Game, GameId, Lesson, Level, Match, MatchEvent, MatchView, Piece, Player, Result, Seat, Step } from '../contract.ts'
import { mix, rng } from '../sim/rng.ts'
import { createThinker, type Thinker } from './thinker.ts'

export type { Thinker } from './thinker.ts'
export type SeatSetup = { player: Player; club: string; away: boolean }
/** Wins or losses in a row against one level. */
export type Count = { level: Level; wins: number; losses: number }
/** Everything that is kept of a match. Plain JSON. */
export type SavedMatch = {
  v: 1; game: GameId; seats: SeatSetup[]; seed: number
  start: unknown; moves: unknown[]; over: boolean; count: Count | null
}
export interface Clock { now(): number; /** Returns a function that cancels. */ after(ms: number, run: () => void): () => void }
export type MatchOptions = {
  game: Game<any, any>
  seats: SeatSetup[]
  /** Which entry of `seats` starts. The seats turn so that it becomes seat 0, and `view.seats` shows the new order. */
  first?: number
  /** Index of a lesson. Lessons are never saved. */
  lesson?: number | null
  /** The last saved data of this game. An open match continues, with its own seats. */
  saved?: SavedMatch | null
  /** Start a new match, and take only the count of wins and losses from `saved`. */
  fresh?: boolean
  save?(data: SavedMatch): void
  seed?: number
  clock?: Clock
  thinker?: Thinker
  /** True while the coach speaks. Lessons wait for the end of his line. */
  speaking?: () => boolean
}

/** True when there is something to continue. */
export const canContinue = (saved: SavedMatch | null | undefined): boolean => !!saved && saved.v === 1 && !saved.over && saved.moves.length > 0

const realClock: Clock = {
  now: () => Date.now(),
  after(ms, run) { const t = setTimeout(run, ms); return () => clearTimeout(t) },
}
/** Thinking time for each level, and how long an answer waits at least and at most after the last picture. */
const THINK: Record<Level, number> = { 1: 300, 2: 400, 3: 800, 4: 1200 }
const WAIT = 600, WAIT_MORE = 300, LATEST = 2000, HINT_TIME = 700, HINT_LATEST = 1500, WARN_LATEST = 800
/** What the page itself may spend on a plain move, in ms. */
const QUICK = 4
/** A lesson waits at most this long for the end of a spoken line, when it was shown and when it was solved. Then the silence. */
const SPEAK_LATEST = 7000, PRAISE_LATEST = 4000, BREATH = 250, LISTEN = 150
/** Without a touch: the hand in a lesson, and the pulse of the pieces at level 1. */
const IDLE_LESSON = 8000, IDLE_MATCH = 15000
const URGENT = ['check', 'mustJump']
const isPerson = (p: Player): boolean => p === 'person'

/** The voice belongs to the device, so the page can ask it. Without one, nobody speaks. */
const voiceSpeaks = (): boolean => { const v = globalThis.speechSynthesis; return !!v && (v.speaking || v.pending) }

/** The pieces after some steps, as the picture shows them. */
export function play(pieces: Piece[], steps: Step[]): Piece[] {
  let out = pieces.map((p) => ({ ...p }))
  for (const x of steps) {
    if (x.do === 'capture') out = out.filter((p) => p.id !== x.id)
    else if (x.do === 'add') out.push({ ...x.piece })
    else if (x.do === 'move' || x.do === 'become') {
      const p = out.find((q) => q.id === x.id)
      if (!p) continue
      if (x.do === 'move') p.cell = x.to
      else { p.kind = x.kind; if (x.seat !== undefined) p.seat = x.seat }
    }
  }
  return out
}

const offerOf = (c: Count | null): 'up' | 'down' | null =>
  !c ? null : c.wins >= 3 && c.level < 4 ? 'up' : c.losses >= 3 && c.level > 1 ? 'down' : null

export const createMatch = (options: MatchOptions): Match => new Play(options)

class Play implements Match {
  private game: Game<any, any>
  private clock: Clock
  private thinker: Thinker
  private keep: ((d: SavedMatch) => void) | undefined
  private listeners = new Set<(e: MatchEvent) => void>()
  private timers = new Set<() => void>()
  /** Goes up whenever everything that is under way becomes void. */
  private round = 0
  private stopped = false

  private seats: SeatSetup[]
  private seed: number
  private states: unknown[] = []
  private moves: unknown[] = []
  private shown: Piece[] = []
  /** Counts the positions that need new pieces. */
  private cast = 0

  private stops: Cell[] = []
  /** How many steps of the move under way were already played. */
  private played = 0
  private alarm: { state: unknown; alert: MatchView['alert'] } | null = null
  private grabbed = false
  private speaking: () => boolean
  private idle: (() => void) | null = null
  private nudged = false
  private busy = false
  private last: Cell[] = []
  private tip: MatchView['hint'] = null
  private warned: MatchView['warning'] = null
  /** The worker still looks whether the last move needs a warning. */
  private checking = false
  private found: MatchView['warning'] = null
  private asking: Seat[] = []
  private helping = false
  private told: MatchView['explain'] = null
  private viewer: Seat | null = 0
  private announced: Seat | null = null

  private asked = false
  /** Number of the last question to the thinker. Answers to older ones are dropped. */
  private question = 0
  private answer: unknown = undefined
  /** When the computer's turn became visible. */
  private since: number | null = null

  private ended: Result | null = null
  private count: Count | null = null
  private countBefore: Count | null = null

  private lesson: { index: number; task: number; state: 'show' | 'try' | 'again' | 'done'; /** The short match at the end. */ free: boolean; misses: number; /** A task of the kind 'find': the answer glows now. */ found: boolean } | null = null
  private current!: MatchView

  constructor(o: MatchOptions) {
    this.game = o.game
    this.clock = o.clock ?? realClock
    this.thinker = o.thinker ?? createThinker(o.game)
    this.speaking = o.speaking ?? voiceSpeaks
    this.seed = o.seed ?? mix(this.clock.now(), 7)
    const turn = o.first ?? 0
    this.seats = o.seats.map((_, i) => ({ ...o.seats[(i + turn) % o.seats.length] }))
    this.thinker.warm()
    const saved = o.saved?.v === 1 && o.saved.game === o.game.id ? o.saved : null
    if (o.lesson !== undefined && o.lesson !== null) { this.openLesson(o.lesson); return }
    this.keep = o.save
    this.count = saved?.count ?? null
    if (saved && !o.fresh && this.restore(saved)) this.proceed()
    else this.begin()
  }

  /* ---------- What others see ---------- */

  get view(): MatchView { return this.current }

  on(listener: (e: MatchEvent) => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /** Every event leaves through here, and its pieces get their names for outside. */
  private emit(e: MatchEvent): void {
    const out: MatchEvent = e.type === 'lift' || e.type === 'putBack' ? { ...e, id: this.name(e.id) }
      : e.type === 'steps' ? { ...e, steps: e.steps.map((x) => this.named(x)) } : e
    for (const l of [...this.listeners]) l(out)
  }

  /** Each lesson position has pieces of its own, so that nobody glides from one to the next. */
  private name(id: number): number { return id + this.cast * 1000 }
  private named(x: Step): Step {
    if (!this.cast) return x
    if (x.do === 'add') return { ...x, piece: { ...x.piece, id: this.name(x.piece.id) } }
    if (x.do === 'capture') return { ...x, id: this.name(x.id), ...(x.by !== undefined && { by: this.name(x.by) }) }
    return x.do === 'move' || x.do === 'become' ? { ...x, id: this.name(x.id) } : x
  }

  private show(): void {
    if (this.stopped) return
    const { game, state, lesson } = this, turn = game.turn(state)
    const ready = this.ready(), options = ready ? this.options() : []
    const choices = ready ? this.choices() : null
    const at = this.stops.length, held = at ? this.heldPiece()?.id ?? null : null
    const to = new Map<Cell, boolean>()
    if (at) for (const m of options) {
      const cell = game.path(state, m)[at]
      if (cell === undefined || to.has(cell)) continue
      const same = options.filter((x) => game.path(state, x)[at] === cell)
      to.set(cell, this.shared(same).slice(this.played).some((x) => x.do === 'capture'))
    }
    const hidden = this.inTask() && !!this.task?.find && !lesson!.found
    const from = ready && !this.played && !hidden ? [...new Set(game.moves(state).map((m) => game.path(state, m)[0]).filter((c) => c !== undefined))] : []
    const def = lesson && game.lessons[lesson.index]
    this.current = {
      game: game.id,
      mode: this.helping ? 'help' : lesson ? 'lesson' : this.ended ? 'over' : 'play',
      seats: this.seats.map((s, i) => ({ ...s, player: this.player(i as Seat) })),
      turn, busy: this.busy,
      thinking: !this.busy && !this.helping && !this.ended && !this.warned && !this.inTask() && !isPerson(this.player(turn)),
      viewer: this.viewer,
      // Explanations are about the real position, without the half move under way.
      pieces: (this.helping && !this.busy ? game.pieces(state, this.viewer) : this.shown).map((p) => (this.cast ? { ...p, id: this.name(p.id) } : p)),
      from, to: [...to].map(([cell, capture]) => ({ cell, capture })), held: held === null ? null : this.name(held),
      last: this.last, hint: this.tip, explain: this.told, warning: this.warned,
      undoAsk: this.asking[0] ?? null, choose: choices && { kinds: choices.map((m) => this.kindOf(m)) }, canUndo: this.canUndo(),
      alert: ready && !this.played ? this.urgent() : null,
      nudge: ready && this.nudged,
      extra: this.busy || this.helping || this.ended || this.played || !this.moves.length ? null : this.reward(),
      lesson: lesson && def ? { index: lesson.index, count: game.lessons.length, task: lesson.task, tasks: def.tasks.length, say: !lesson.free && lesson.found ? this.task!.find! : (!lesson.free && this.task?.say) || def.say, state: lesson.state, free: lesson.free } : null,
      result: this.ended, offer: this.ended && !lesson ? offerOf(this.count) : null,
    }
    this.watch()
    this.emit({ type: 'view', view: this.current })
  }

  /* ---------- Small questions ---------- */

  private get state(): any { return this.states[this.states.length - 1] }
  private inTask(): boolean { return !!this.lesson && !this.lesson.free }
  private get task(): Lesson<any, any>['tasks'][number] | undefined { return this.lesson ? this.game.lessons[this.lesson.index].tasks[this.lesson.task] : undefined }

  private player(seat: Seat): Player {
    if (this.lesson) return seat === this.game.turn(this.states[0]) ? 'person' : 1
    return this.seats[seat]?.player ?? 1
  }
  private persons(): Seat[] { return this.seats.map((_, i) => i as Seat).filter((i) => isPerson(this.player(i))) }
  private computerLevel(): Level | null {
    const p = this.seats.map((_, i) => this.player(i as Seat)).filter((x): x is Level => !isPerson(x))
    return p.length ? p[0] : null
  }

  /** A person may act on the board now. */
  private ready(): boolean {
    return !this.stopped && !this.busy && !this.helping && !this.ended && !this.warned && !this.asking.length && this.viewer !== null
      && isPerson(this.player(this.game.turn(this.state))) && (!this.inTask() || (!this.moves.length && (this.lesson!.state === 'try' || this.lesson!.state === 'again')))
  }

  /** The legal moves that fit the stops so far. */
  private options(stops = this.stops): any[] {
    return this.game.moves(this.state).filter((m) => { const p = this.game.path(this.state, m); return stops.every((c, i) => p[i] === c) })
  }

  /** The steps that all of these moves begin with. */
  private shared(moves: any[]): Step[] {
    if (!moves.length) return []
    const [first, ...rest] = moves.map((m) => this.game.steps(this.state, m))
    let n = first.length
    for (const other of rest) {
      let i = 0
      while (i < n && i < other.length && JSON.stringify(first[i]) === JSON.stringify(other[i])) i++
      n = i
    }
    return first.slice(0, n)
  }

  /** Did the last move earn another turn? */
  private reward(): { rule: string; cells: Cell[] } | null {
    const n = this.moves.length
    return this.game.extra?.(this.states[n - 1], this.moves[n - 1]) ?? null
  }

  /** The rule that the player must not miss now. Worked out once for each position. */
  private urgent(): MatchView['alert'] {
    const { state } = this
    if (this.alarm?.state !== state) {
      const now = this.game.explain(state, null).now?.find((x) => URGENT.includes(x.rule))
      this.alarm = { state, alert: now ? { rule: now.rule, cells: now.cells } : null }
    }
    return this.alarm!.alert
  }

  /** What the moving piece turns into. */
  private kindOf(m: any): string {
    for (const x of this.game.steps(this.state, m)) if (x.do === 'become') return x.kind
    return ''
  }

  /** Several moves share the whole path, and only the new kind of the piece tells them apart. */
  private choices(moves = this.stops.length ? this.options() : []): any[] | null {
    if (moves.length < 2 || moves.some((m) => this.game.path(this.state, m).length !== this.stops.length)) return null
    const kinds = moves.map((m) => this.kindOf(m))
    return kinds.every(Boolean) && new Set(kinds).size === kinds.length ? moves : null
  }

  private heldPiece(): Piece | undefined {
    const seat = this.game.turn(this.state)
    return this.game.pieces(this.state, this.viewer).filter((p) => p.cell === this.stops[0] && (p.seat === seat || p.seat === null)).pop()
  }

  /* ---------- Time ---------- */

  private later(ms: number, run: () => void): () => void {
    const round = this.round
    const cancel = this.clock.after(ms, () => { this.timers.delete(cancel); if (round === this.round) run() })
    this.timers.add(cancel)
    return () => { cancel(); this.timers.delete(cancel) }
  }

  /** Makes every picture, answer and timer that is under way void. */
  private halt(): void {
    this.round++
    for (const cancel of this.timers) cancel()
    this.timers.clear()
    this.thinker.stop()
    this.busy = false
    this.forget()
  }

  /** Goes on after the line that is being spoken, or at the limit. */
  private afterWords(least: number, most: number, run: () => void): void {
    const began = this.clock.now()
    const listen = (silent: number) => this.later(LISTEN, () => {
      const quiet = this.speaking() ? 0 : silent + LISTEN
      if (quiet >= BREATH || this.clock.now() - began >= most) run()
      else listen(quiet)
    })
    this.later(least, () => (this.speaking() ? listen(0) : run()))
  }

  /** Starts the wait for a touch again. */
  private watch(): void {
    this.idle?.()
    this.idle = null
    if (this.nudged || this.tip || !this.ready() || this.choices()) return
    if (this.lesson) this.idle = this.later(IDLE_LESSON, () => { this.reveal(); this.hint() })
    else if (this.computerLevel() === 1) this.idle = this.later(IDLE_MATCH, () => { this.nudged = true; this.show() })
  }

  /** Any touch ends the pulse. */
  private touched(): void {
    if (this.stopped) return
    const nudged = this.nudged
    this.nudged = false
    if (nudged) this.show()
    else this.watch()
  }

  /** A task to find something: now the answer glows, and the rule is said. */
  private reveal(): boolean {
    if (!this.inTask() || !this.task?.find || this.lesson!.found) return false
    this.lesson!.found = true
    return true
  }

  private forget(): void { this.question++; this.asked = false; this.answer = undefined; this.since = null; this.checking = false; this.found = null }

  private picture(steps: Step[], then: () => void): void {
    this.busy = true
    const round = this.round
    let open = true
    const done = () => {
      if (!open) return
      open = false
      cancel()
      this.timers.delete(cancel)
      if (round !== this.round) return
      this.busy = false
      then()
    }
    // If nobody plays the steps, the match goes on by itself.
    const beats = new Set(steps.map((x) => x.beat)).size
    const cancel = this.listeners.size && steps.length ? this.clock.after(1500 + 1300 * beats, done) : () => {}
    this.timers.add(cancel)
    this.show()
    if (!open || round !== this.round) return
    if (this.listeners.size && steps.length) this.emit({ type: 'steps', steps, done })
    else done()
  }

  /* ---------- The course of a match ---------- */

  private begin(): void {
    this.reset([this.game.start(this.seed, this.seats.length)])
    const level = this.computerLevel()
    if (this.count && (this.count.level !== level || offerOf(this.count))) this.count = null
    this.proceed()
  }

  private reset(states: unknown[], moves: unknown[] = []): void {
    this.states = states; this.moves = moves
    this.ended = null; this.warned = null; this.asking = []; this.announced = null; this.told = null
    this.viewer = this.persons()[0] ?? 0
    this.dropSelection(); this.tip = null
    this.last = this.lastPath()
    this.shown = this.game.pieces(this.state, this.viewer)
  }

  private lastPath(): Cell[] {
    const n = this.moves.length
    return n ? this.game.path(this.states[n - 1], this.moves[n - 1]) : []
  }

  private restore(saved: SavedMatch): boolean {
    const states: any[] = [saved.start]
    try {
      for (const m of saved.moves as any[]) {
        const s = states[states.length - 1]
        const legal = this.game.moves(s).find((x) => this.game.same(x, m))
        if (!legal) return false
        states.push(this.game.apply(s, legal))
      }
      this.seats = saved.seats; this.seed = saved.seed
      this.reset(states, [...saved.moves])
    } catch { return false }
    this.ended = this.game.result(this.state)
    const c = this.count
    if (this.ended && c) this.countBefore = { ...c, wins: Math.max(0, c.wins - 1), losses: Math.max(0, c.losses - 1) }
    // Somebody else may hold the device now.
    if (!this.ended && this.persons().length > 1 && this.secret()) { this.viewer = null; this.shown = this.game.pieces(this.state, null) }
    return true
  }

  private store(): void {
    if (this.lesson) return
    this.keep?.({ v: 1, game: this.game.id, seats: this.seats, seed: this.seed, start: this.states[0], moves: [...this.moves], over: !!this.ended, count: this.count })
  }

  /** Brings the match forward from a resting position: end, curtain, turn of a person or of the computer. */
  private proceed(): void {
    if (this.stopped || this.busy) return
    if (this.helping || this.ended || this.warned || this.checking || this.inTask()) return this.show()
    const over = this.game.result(this.state)
    if (over) return this.finish(over)
    const { state } = this, turn = this.game.turn(state), person = isPerson(this.player(turn))
    const people = this.persons()
    if (person && people.length > 1 && this.viewer !== turn) {
      this.viewer = this.secret() ? null : turn
    }
    this.shown = this.playedPieces()
    this.show()
    if (this.announced !== turn) { this.announced = turn; this.emit({ type: 'turn', seat: turn }) }
    if (this.busy || this.stopped || this.helping || state !== this.state) return
    if (!person) { this.since ??= this.clock.now(); this.think(); this.deliver() }
    else if (this.viewer !== null && this.onlyPass()) this.later(WAIT, () => this.commit(this.game.moves(this.state)[0]))
  }

  /** True when a player has something that others must not see. */
  private secret(): boolean { return !!this.game.guess && this.game.pieces(this.state, this.game.turn(this.state)).some((p) => p.hidden) }

  private playedPieces(): Piece[] {
    const pieces = this.game.pieces(this.state, this.viewer)
    return this.played ? play(pieces, this.shared(this.options()).slice(0, this.played)) : pieces
  }

  /** Nothing to tap, such as a forced pass. */
  private onlyPass(state: any = this.state): boolean { return this.game.moves(state).every((m) => this.game.path(state, m).length === 0) }

  private commit(m: any): void {
    const before = this.state, seat = this.game.turn(before)
    const steps = this.game.steps(before, m).slice(this.played)
    const next = this.game.apply(before, m), over = this.game.result(next)
    this.states.push(next); this.moves.push(m)
    this.dropSelection()
    this.tip = null; this.asking = []
    // An open hint must not keep the computer waiting.
    this.thinker.stop()
    this.forget()
    this.last = this.game.path(before, m)
    // Pieces of somebody else stay hidden until the curtain opens, so the viewer changes only at rest.
    if (!this.inTask()) {
      this.store()
      // The computer starts while the picture still plays.
      if (over) this.found = this.stalemates(before, over, seat)
      else if (this.warns(seat)) this.check(before, m)
      else this.thinkAhead()
    }
    this.picture(steps, () => {
      this.shown = this.game.pieces(this.state, this.viewer)
      if (this.inTask()) return this.judge(before, m)
      this.warned = this.found
      if (this.checking) this.later(WARN_LATEST, () => { if (this.checking) { this.checking = false; this.proceed() } })
      this.proceed()
    })
  }

  private thinkAhead(): void { if (!isPerson(this.player(this.game.turn(this.state)))) this.think() }

  private warns(seat: Seat): boolean {
    return isPerson(this.player(seat)) && this.persons().length === 1 && this.computerLevel() === 1
  }

  /** A side that is ahead is about to give the win away. */
  private stalemates(before: any, over: Result, seat: Seat): MatchView['warning'] {
    const { game } = this
    if (over.why !== 'stalemate' || !this.warns(seat) || game.value(before, seat) < 100) return null
    const other = game.moves(before).some((m) => game.result(game.apply(before, m))?.why !== 'stalemate')
    return other ? { cells: over.cells ?? [], why: 'stalemate' } : null
  }

  /** The worker looks at the move while its picture plays. The computer thinks only when there is nothing to warn about. */
  private check(before: any, m: any): void {
    this.checking = true
    const question = ++this.question
    const end = (cells: Cell[] | null) => {
      if (question !== this.question || !this.checking || this.stopped) return
      this.checking = false
      this.found = cells && { cells, why: 'open' }
      if (!cells) this.thinkAhead()
      if (!this.busy) { this.warned = this.found; this.proceed() }
    }
    this.thinker.warn(before, m, this.seed).then(end, () => end(null))
  }

  private finish(over: Result): void {
    this.ended = over
    this.shown = this.game.pieces(this.state, this.viewer)
    if (this.lesson) {
      const won = !over.winners.length || over.winners.includes(this.persons()[0])
      this.lesson.state = won ? 'done' : 'again'
      this.show()
      if (!won) this.later(2500, () => this.openMatchLesson('again'))
      return
    }
    const level = this.computerLevel(), people = this.persons()
    this.countBefore = this.count
    if (level && people.length === 1) {
      const old = this.count?.level === level ? this.count : { level, wins: 0, losses: 0 }
      this.count = !over.winners.length ? { level, wins: 0, losses: 0 }
        : over.winners.includes(people[0]) ? { level, wins: old.wins + 1, losses: 0 } : { level, wins: 0, losses: old.losses + 1 }
    }
    this.store()
    this.show()
    this.emit({ type: 'over', result: over })
  }

  /* ---------- The computer ---------- */

  private think(): void {
    if (this.asked || this.helping) return
    this.asked = true
    const { state } = this, question = ++this.question, level = this.player(this.game.turn(state)) as Level
    const fresh = () => question === this.question && !this.stopped
    this.thinker.move(state, level, mix(this.seed, this.moves.length), THINK[level]).then(
      (m) => { if (fresh()) { this.answer = this.legal(m) ?? this.quickMove(); this.deliver() } },
      () => { if (fresh()) { this.answer = this.quickMove(); this.deliver() } },
    )
  }

  private legal(m: any): any { return m ? this.game.moves(this.state).find((x) => this.game.same(x, m)) : undefined }

  /** A plain move when the thinker fails or is late: the best of those that the page can look at in a few ms. */
  private quickMove(among?: any[]): any {
    const { game, state } = this, seat = game.turn(state), random = rng(mix(this.seed, this.moves.length))
    const moves = [...(among ?? game.moves(state))], known = game.guess ? game.guess(state, seat, this.seed) : state
    const end = performance.now() + QUICK
    let found = moves[0], best = -Infinity
    while (moves.length && (best === -Infinity || performance.now() < end)) {
      const [m] = moves.splice(Math.floor(random() * moves.length), 1)
      const next = game.apply(known, m), over = game.result(next)
      const score = over ? (over.winners.includes(seat) ? 1e6 : over.winners.length ? -1e6 : 0) : game.value(next, seat)
      if (score > best) { best = score; found = m }
    }
    return found
  }

  private deliver(): void {
    if (this.since === null || this.busy || this.helping) return
    const { state } = this, gone = this.clock.now() - this.since
    const send = (m: () => any) => { if (state === this.state && !this.busy && !this.helping && !this.ended) this.commit(m()) }
    if (this.answer === undefined) { this.later(Math.max(0, LATEST - gone), () => send(() => this.answer ?? this.quickMove())); return }
    const wait = WAIT + mix(this.seed, this.moves.length, 3) % WAIT_MORE
    this.later(Math.max(0, wait - gone), () => send(() => this.answer))
  }

  /* ---------- Touch ---------- */

  tap(cell: Cell | null): void {
    if (this.stopped) return
    this.touched()
    if (this.helping) { this.told = this.game.explain(this.state, cell); return this.show() }
    if (this.inTask() && this.lesson!.state === 'show') return this.openTask('try')
    if (!this.ready() || this.choices()) return
    const grabbed = this.grabbed
    this.grabbed = false
    const here = this.stops[this.stops.length - 1]
    if (cell === null) return this.putBack()
    if (this.stops.length) {
      if (this.advance(cell)) return
      if (cell === here) {
        const whole = this.options().find((m) => this.game.path(this.state, m).length === this.stops.length)
        if (whole) return this.commit(whole)
        if (!grabbed) this.putBack()
        return
      }
      if (!this.played && this.select(cell)) return
    } else if (this.select(cell)) return
    this.emit({ type: 'refuse', cell })
    if (this.reveal()) this.show()
  }

  grab(cell: Cell): boolean {
    this.touched()
    if (!this.ready() || this.choices()) return false
    if (this.played) {
      if (cell !== this.stops[this.stops.length - 1]) return false
      const held = this.heldPiece()
      if (held) this.emit({ type: 'lift', id: held.id })
      return !!held
    }
    if (this.stops[0] === cell) {
      const held = this.heldPiece()
      if (held) this.emit({ type: 'lift', id: held.id })
      return !!held
    }
    const moves = this.options([cell])
    if (!moves.some((m) => this.game.path(this.state, m).length > 1)) return false
    const old = this.stops
    this.stops = [cell]
    if (!this.heldPiece()) { this.stops = old; return false }
    this.stops = old
    this.select(cell)
    this.grabbed = true
    return true
  }

  drop(cell: Cell | null): void {
    if (this.stopped || !this.stops.length || !this.ready() || this.choices()) return
    this.grabbed = false
    if (cell !== null && cell !== this.stops[this.stops.length - 1]) {
      if (this.advance(cell)) return
      this.emit({ type: 'refuse', cell })
    } else if (cell !== null && this.advance(cell)) return
    this.putBack()
  }

  private select(cell: Cell): boolean {
    const moves = this.options([cell])
    if (!moves.length) return false
    const old = this.stops.length ? this.heldPiece() : undefined
    this.stops = [cell]
    const held = this.heldPiece()
    if (held && moves.some((m) => this.game.path(this.state, m).length > 1)) {
      if (old) this.emit({ type: 'putBack', id: old.id })
      this.emit({ type: 'lift', id: held.id })
      this.show()
    } else this.follow(moves)
    return true
  }

  /** Goes on to a stop, or over several stops at once when only one way leads there. */
  private advance(cell: Cell): boolean {
    const at = this.stops.length, moves = this.options(), { state, game } = this
    let way = moves.some((m) => game.path(state, m)[at] === cell) ? [...this.stops, cell] : null
    if (!way) {
      const ways = new Map<string, Cell[]>()
      for (const m of moves) {
        const path = game.path(state, m), i = path.indexOf(cell, at)
        if (i >= 0) ways.set(path.slice(0, i + 1).join(), path.slice(0, i + 1))
      }
      if (ways.size === 1) way = [...ways.values()][0]
    }
    if (!way) return false
    this.stops = way
    this.follow(this.options())
    return true
  }

  /** Finishes the move when one way is left. Otherwise it plays what is already certain. */
  private follow(moves: any[]): void {
    const { game, state, stops } = this
    if (moves.length === 1 || (!this.choices(moves) && moves.every((m) => game.path(state, m).length === stops.length))) return this.commit(moves[0])
    // The hand stays as long as the player follows it.
    if (this.tip && !stops.every((c, i) => this.tip!.path[i] === c)) this.tip = null
    const certain = this.shared(moves), now = certain.slice(this.played)
    if (!now.length) return this.show()
    this.played = certain.length
    this.picture(now, () => {
      this.shown = this.playedPieces()
      this.show()
    })
  }

  pick(kind: string): void {
    const move = this.ready() ? this.choices()?.find((m) => this.kindOf(m) === kind) : undefined
    if (move) this.commit(move)
  }

  private dropSelection(): void { this.nudged = false; this.stops = []; this.played = 0; this.grabbed = false }

  private putBack(): void {
    if (!this.stops.length) return
    const held = this.heldPiece()
    // After the first jump, the move has begun and only undo leads back.
    if (!this.played) this.stops = []
    if (held) this.emit({ type: 'putBack', id: held.id })
    this.show()
  }

  /* ---------- Undo ---------- */

  /** The position to go back to: the last one where a person had a choice. */
  private undoTo(): number {
    for (let i = this.states.length - 2; i >= 0; i--) {
      if (isPerson(this.player(this.game.turn(this.states[i]))) && !this.onlyPass(this.states[i])) return i
    }
    return -1
  }

  private canUndo(): boolean {
    if (this.inTask() && !this.stopped && !this.helping) return this.played > 0
    if (this.stopped || this.helping || this.asking.length || (this.lesson && this.ended)) return false
    return this.played > 0 || (this.undoTo() >= 0 && (this.persons().length < 2 || !this.busy))
  }

  undo(): void {
    if (!this.canUndo()) return
    if (this.played) {
      this.halt(); this.dropSelection()
      this.shown = this.game.pieces(this.state, this.viewer)
      return this.proceed()
    }
    const people = this.persons()
    if (people.length > 1) {
      const asker = this.game.turn(this.states[this.undoTo()])
      this.asking = people.filter((p) => p !== asker)
      return this.show()
    }
    this.takeBack()
  }

  agreeUndo(yes: boolean): void {
    if (!this.asking.length || this.helping || this.stopped) return
    if (!yes) { this.asking = []; return this.show() }
    this.asking.shift()
    if (this.asking.length) this.show()
    else this.takeBack()
  }

  private takeBack(): void {
    const to = this.undoTo()
    if (to < 0) return
    if (this.ended) this.count = this.countBefore
    this.halt()
    const viewer = this.viewer
    this.reset(this.states.slice(0, to + 1), this.moves.slice(0, to))
    this.viewer = this.persons().length > 1 ? viewer : this.viewer
    this.store()
    this.proceed()
  }

  /* ---------- Hint, help, warning, curtain ---------- */

  hint(): void {
    if (!this.ready() || this.choices()) return
    const { state, round, played, game } = this
    let among = this.stops.length ? this.options() : undefined
    if (this.inTask()) {
      // In a lesson the way is known, and only the reason is open.
      const t = this.task!, right = (m: any) => !t.good || t.good(state, m), legal = among ?? game.moves(state)
      const find = (list: any[]) => list.find((m) => t.show && game.same(m, t.show)) ?? list.find(right)
      const way = find(legal) ?? (this.played ? undefined : find(game.moves(state)))
      if (!way) return
      among = [way]
    }
    let open = true
    const give = (m: any, why: string) => {
      if (!open || round !== this.round || state !== this.state || played !== this.played || !this.ready()) return
      open = false
      this.tip = { path: game.path(state, m), why }
      this.show()
    }
    const plain = () => { if (open && round === this.round && state === this.state) give(this.quickMove(among), 'good') }
    this.later(HINT_LATEST, plain)
    this.thinker.hint(state, this.seed, HINT_TIME, among).then((h) => {
      const m = state === this.state ? this.legal(h.move) : undefined
      if (m) give(m, h.why)
      else plain()
    }, plain)
  }

  help(on: boolean): void {
    if (this.stopped || on === this.helping) return
    this.helping = on
    this.told = null
    if (on) {
      // A picture under way plays to its end. Everything else waits.
      if (!this.busy) this.halt()
      else { this.thinker.stop(); this.forget() }
      return this.show()
    }
    if (this.busy) return this.show()
    if (this.lesson && this.ended && this.lesson.state === 'again') return this.openMatchLesson('again')
    if (this.inTask()) {
      if (this.lesson!.state === 'show') return this.openTask('show')
      if (this.moves.length) return this.judged()
    }
    this.proceed()
  }

  keepMove(): void {
    if (!this.warned || this.helping || this.stopped) return
    this.warned = null
    this.proceed()
  }

  openCurtain(): void {
    if (this.viewer !== null || this.helping || this.stopped || this.ended) return
    this.viewer = this.game.turn(this.state)
    this.proceed()
  }

  /* ---------- Lessons ---------- */

  private openLesson(index: number): void {
    const def = this.game.lessons[index]
    if (!def) throw new Error(`No lesson ${index} in ${this.game.id}`)
    this.halt()
    this.helping = false
    this.lesson = { index, task: 0, state: 'try', free: false, misses: 0, found: false }
    if (def.tasks.length) this.openTask(def.tasks[0].show ? 'show' : 'try', true)
    else this.openMatchLesson('try')
  }

  /** New pieces for a new position. Also when a piece would have to change back, such as a king into a man. */
  private recast(next: Piece[], fresh: boolean): void {
    const old = new Map(this.shown.map((p) => [p.id, p]))
    if (old.size && (fresh || next.some((p) => { const o = old.get(p.id); return o && (o.kind !== p.kind || o.seat !== p.seat) }))) this.cast++
  }

  private openTask(state: 'show' | 'try' | 'again', fresh = false): void {
    const lesson = this.lesson!, task = this.task!
    this.halt()
    lesson.state = state
    this.recast(this.game.pieces(task.start, this.viewer), fresh)
    this.reset([task.start])
    this.viewer = this.game.turn(task.start)
    this.shown = this.game.pieces(task.start, this.viewer)
    const show = task.show
    if (state === 'show' && show) {
      const demonstrate = () => {
        this.tip = { path: this.game.path(task.start, show), why: 'show' }
        this.shown = this.game.pieces(task.start, this.viewer)
        this.show()
        if (this.helping) return
        this.later(900, () => this.picture(this.game.steps(task.start, show), () => {
          this.shown = this.game.pieces(this.game.apply(task.start, show), this.viewer)
          this.show()
          if (!this.helping) this.afterWords(900, SPEAK_LATEST, () => this.openTask('try'))
        }))
      }
      if (!task.before) return demonstrate()
      const { start, move } = task.before
      this.shown = this.game.pieces(start, this.viewer)
      this.show()
      this.later(900, () => this.picture(this.game.steps(start, move), demonstrate))
      return
    }
    // After two misses, the hand shows the way.
    this.show()
    if (state === 'again' && lesson.misses >= 2) this.hint()
  }

  /** After a move in a task: right goes on, wrong starts the task again. */
  private judge(before: any, m: any): void {
    const good = this.task!.good
    if (good && !good(before, m)) { this.lesson!.misses++; this.lesson!.state = 'again' } else this.lesson!.misses = -1
    // Help waits with the next step until it closes.
    this.show()
    if (this.helping) return
    const next = this.lesson!.misses < 0 ? this.task!.then?.(this.state) ?? [] : []
    if (next.length) this.later(600, () => this.playOut(next))
    else this.afterWords(900, PRAISE_LATEST, () => this.judged())
  }

  /** The coach plays the rest of a solved task. */
  private playOut([m, ...rest]: any[]): void {
    const before = this.state
    this.states.push(this.game.apply(before, m)); this.moves.push(m)
    this.last = this.game.path(before, m)
    this.picture(this.game.steps(before, m), () => {
      this.shown = this.game.pieces(this.state, this.viewer)
      this.show()
      if (this.helping) return
      if (rest.length) this.later(600, () => this.playOut(rest))
      else this.afterWords(900, PRAISE_LATEST, () => this.judged())
    })
  }

  private judged(): void {
    const lesson = this.lesson!, def = this.game.lessons[lesson.index]
    if (lesson.misses >= 0) return this.openTask('again')
    lesson.misses = 0; lesson.found = false
    if (lesson.task + 1 < def.tasks.length) { lesson.task++; return this.openTask(this.task!.show ? 'show' : 'try', true) }
    if (def.match !== undefined) return this.openMatchLesson('try')
    lesson.state = 'done'
    this.show()
  }

  private openMatchLesson(state: 'try' | 'again'): void {
    const lesson = this.lesson!, start = this.game.lessons[lesson.index].match
    this.halt()
    lesson.free = true; lesson.state = state
    this.recast(this.game.pieces(start, this.viewer), true)
    this.reset([start])
    this.proceed()
  }

  nextLesson(): void {
    if (this.stopped || !this.lesson || this.lesson.index + 1 >= this.game.lessons.length) return
    this.openLesson(this.lesson.index + 1)
  }

  repeatLesson(): void { if (!this.stopped && this.lesson) this.openLesson(this.lesson.index) }

  /* ---------- New match, and the end ---------- */

  again(level?: Level): void {
    if (this.stopped) return
    if (this.lesson) return this.repeatLesson()
    this.halt()
    this.helping = false
    if (level) this.seats = this.seats.map((s) => (isPerson(s.player) ? s : { ...s, player: level }))
    this.seed = mix(this.seed, this.clock.now(), this.moves.length)
    this.begin()
    this.store()
  }

  stop(): void {
    if (this.stopped) return
    this.halt()
    this.stopped = true
    this.thinker.close?.()
    this.listeners.clear()
  }
}
