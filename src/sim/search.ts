/**
 * The shared computer player: iterative deepening negamax with alpha-beta for every Game. One side may move several
 * times in a row. With more than two seats, all others count as one team against the player who thinks.
 * The same seed and node budget give the same move. Time comes in as `until`, which returns true when it is over.
 */
import type { Cell, Game, Level, Piece, Seat } from '../contract.ts'
import { mix, pick, rng } from './rng.ts'

/** Extras that a game may put beside the contract. All are optional, and make the search faster or better. */
export type Hooks<S, M> = {
  /** A number or string that is equal for equal positions (with the side to move). Turns the position table on. */
  key?(s: S): number | string
  /** A move that changes the balance at once, such as a capture. The search does not stop before these. */
  loud?(s: S, m: M): boolean
  /** Legal moves when it is already known that the match goes on. */
  quick?(s: S): M[]
  /** What one captured piece counts, for warnings. 1 when left out. */
  worth?(kind: string): number
  /** A better reason for a hint, as a word key. */
  why?(s: S, m: M): string | null
  /** Changes the strength of single levels. */
  tune?: Partial<Tuning>
}
/** `noise` and `spread` are in units of `value`, the others are chances from 0 to 1. */
export type Tuning = {
  /** Level 1: how often it just plays any move, and how badly it judges. */
  random: number; noise: number
  /** Level 1: how often it notices that a move leaves something open. Needed where forced captures make a blind player helpless. */
  careful: number
  /** Level 2: how often it misses the answer to a move, and how badly it judges. */
  miss: number; blur: number
  /** Level 3: plies, how badly it judges, and how often it overlooks the answer to a move. */
  plies: number; spread: number; slip: number
}
export const TUNING: Tuning = { random: 0.2, noise: 40, careful: 0, miss: 0.2, blur: 20, plies: 3, spread: 4, slip: 0 }

type Playable<S, M> = Game<S, M> & Hooks<S, M>
type Until = () => boolean
const WIN = 1_000_000
const SURE = WIN - 1000
const TABLE_SIZE = 120_000
const MAX_PLY = 60

type Entry = { depth: number; score: number; bound: -1 | 0 | 1; move: number }

class Searcher<S, M> {
  nodes = 0
  stopped = false
  private table = new Map<number | string, Entry>()
  private killers: (M | undefined)[] = []
  private game: Playable<S, M>
  private root: Seat
  private until: Until
  private limit: number
  /** Without it, the search ends at its depth even in the middle of an exchange. */
  private calm: boolean
  constructor(game: Playable<S, M>, root: Seat, until: Until, limit: number, calm = true) {
    this.game = game; this.root = root; this.until = until; this.limit = limit; this.calm = calm
  }

  /** True when the side to move is the one that thinks. */
  private own(s: S): boolean { return this.game.turn(s) === this.root }
  private value(s: S, own: boolean): number { const v = this.game.value(s, this.root); return own ? v : -v }
  private loud(s: S, m: M): boolean { return this.game.loud ? this.game.loud(s, m) : takes(this.game, s, m).length > 0 }
  forget(): void { this.table.clear(); this.killers = [] }

  /** The score for the side to move in `s` of playing `m`. */
  after(s: S, m: M, depth: number, alpha: number, beta: number, ply: number): number {
    const next = this.game.apply(s, m)
    return this.own(next) === this.own(s) ? this.search(next, depth, alpha, beta, ply) : -this.search(next, depth, -beta, -alpha, ply)
  }

  search(s: S, depth: number, alpha: number, beta: number, ply: number): number {
    this.nodes++
    if (this.stopped || this.nodes >= this.limit || ((this.nodes & 31) === 0 && this.until())) { this.stopped = true; return 0 }
    const { game } = this, own = this.own(s), over = game.result(s)
    if (over) return over.winners.length === 0 ? 0 : over.winners.includes(this.root) === own ? WIN - ply : ply - WIN
    if (ply >= MAX_PLY) return this.value(s, own)
    const moves = game.quick ? game.quick(s) : game.moves(s)
    if (depth <= 0) return this.settle(s, moves, own, alpha, beta, ply)

    const key = game.key?.(s), known = key === undefined ? undefined : this.table.get(key)
    if (known && known.depth >= depth) {
      const score = known.score > SURE ? known.score - ply : known.score < -SURE ? known.score + ply : known.score
      if (known.bound === 0 || (known.bound === 1 && score >= beta) || (known.bound === -1 && score <= alpha)) return score
    }
    const start = alpha, order = this.order(s, moves, known?.move ?? -1, ply)
    let best = -Infinity, bestIndex = order[0]
    for (const i of order) {
      // A single legal move costs no depth, so forced exchanges are seen to their end.
      const score = this.after(s, moves[i], moves.length === 1 ? depth : depth - 1, alpha, beta, ply + 1)
      if (this.stopped) return 0
      if (score > best) { best = score; bestIndex = i }
      if (score > alpha) alpha = score
      if (alpha >= beta) { this.killers[ply] = moves[i]; break }
    }
    if (key !== undefined) {
      if (this.table.size >= TABLE_SIZE) this.table.clear()
      const score = best > SURE ? best + ply : best < -SURE ? best - ply : best
      this.table.set(key, { depth, score, bound: best >= beta ? 1 : best <= start ? -1 : 0, move: bestIndex })
    }
    return best
  }

  /** At the end of the depth: play on while there are captures, and never judge in the middle of a forced exchange. */
  private settle(s: S, moves: M[], own: boolean, alpha: number, beta: number, ply: number): number {
    const still = this.value(s, own)
    if (!this.calm) return still
    const loud = moves.filter((m) => this.loud(s, m))
    if (!loud.length) return still
    let best = -Infinity
    if (loud.length < moves.length) {
      best = still
      if (best >= beta) return best
      if (best > alpha) alpha = best
    }
    for (const m of loud) {
      const score = this.after(s, m, 0, alpha, beta, ply + 1)
      if (this.stopped) return 0
      if (score > best) best = score
      if (score > alpha) alpha = score
      if (alpha >= beta) break
    }
    return best
  }

  private order(s: S, moves: M[], first: number, ply: number): number[] {
    const killer = this.killers[ply], rank: number[] = []
    for (let i = 0; i < moves.length; i++) {
      rank.push(i === first ? 3 : this.loud(s, moves[i]) ? 2 : killer !== undefined && this.game.same(killer, moves[i]) ? 1 : 0)
    }
    return moves.map((_, i) => i).sort((a, b) => rank[b] - rank[a] || a - b)
  }
}

const shuffled = <T>(list: readonly T[], random: () => number): T[] => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
  return out
}

/** What the thinker may know: the position itself, or some guesses at what is hidden. */
function views<S, M>(game: Playable<S, M>, s: S, seed: number, count: number): S[] {
  const { guess } = game
  if (!guess) return [s]
  return Array.from({ length: count }, (_, i) => guess(s, game.turn(s), mix(seed, i)))
}

/** The strongest move inside the limits. */
function deepest<S, M>(game: Playable<S, M>, s: S, moves: M[], seed: number, until: Until, nodes: number, plies: number): M {
  const worlds = views(game, s, seed, 5)
  const searcher = new Searcher(game, game.turn(s), until, nodes)
  let order = shuffled(moves, rng(seed))
  // A move to fall back on, should the time end before the first depth is done.
  for (let depth = 1; depth <= plies; depth++) {
    let best = -Infinity, found = order[0]
    const scores = new Map<M, number>()
    for (const m of order) {
      let sum = 0
      for (const world of worlds) {
        if (worlds.length > 1) searcher.forget()
        sum += searcher.after(world, m, depth - 1, worlds.length > 1 ? -Infinity : best, Infinity, 1)
        if (searcher.stopped) return found
      }
      const score = sum / worlds.length
      scores.set(m, score)
      if (score > best) { best = score; found = m }
    }
    order = [found, ...order.filter((m) => m !== found).sort((a, b) => scores.get(b)! - scores.get(a)!)]
    if (best > SURE || best < -SURE && depth > 12) break
  }
  return order[0]
}

/** Scores each move on its own, then takes the best one after some blur. */
function judged<S, M>(moves: M[], random: () => number, blur: number, score: (m: M) => number): M {
  let best = -Infinity, found = moves[0]
  for (const m of shuffled(moves, random)) {
    const x = score(m) + (random() + random() - 1) * blur
    if (x > best) { best = x; found = m }
  }
  return found
}

/** The move of a computer player. `until` returns true when the time is over. */
export function choose<S, M>(game: Game<S, M>, s: S, level: Level, seed: number, until: Until, nodes = Infinity): M {
  const moves = game.moves(s)
  if (moves.length === 1) return moves[0]
  if (game.think) {
    const m = game.think(s, level, seed, until)
    return moves.find((x) => game.same(x, m)) ?? moves[0]
  }
  const play: Playable<S, M> = game
  const seat = game.turn(s), random = rng(seed), t: Tuning = { ...TUNING, ...play.tune }
  if (level === 4) return deepest(play, s, moves, seed, until, nodes, 40)

  const worlds = views(play, s, seed, level === 1 ? 1 : 3)
  // Only the position right after the own move.
  const glance = (m: M): number => {
    const next = game.apply(worlds[0], m), over = game.result(next)
    if (over) return over.winners.includes(seat) ? WIN : over.winners.length ? -WIN : 0
    return game.value(next, seat)
  }
  if (level === 1) {
    // Even a beginner takes a win that is right there.
    const win = moves.find((m) => glance(m) === WIN)
    if (win && random() >= t.random) return win
    if (random() < t.random) return pick(moves, random)
    const near = new Searcher(play, seat, until, nodes, false)
    return judged(moves, random, t.noise, (m) => {
      if (!t.careful || random() >= t.careful) return glance(m)
      const score = near.after(worlds[0], m, 1, -Infinity, Infinity, 1)
      return near.stopped ? glance(m) : score
    })
  }
  const searcher = new Searcher(play, seat, until, nodes, level === 3)
  const look = (m: M, plies: number): number => {
    let sum = 0
    for (const world of worlds) {
      if (worlds.length > 1) searcher.forget()
      sum += searcher.after(world, m, plies - 1, -Infinity, Infinity, 1)
      if (searcher.stopped) return glance(m)
    }
    return sum / worlds.length
  }
  if (level === 2) return judged(moves, random, t.blur, (m) => (random() < t.miss ? glance(m) : look(m, 2)))
  return judged(moves, random, t.spread, (m) => (t.slip && random() < t.slip ? glance(m) : look(m, t.plies)))
}

const WORTH: Record<string, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9 }
/** The pieces of other seats that a move takes. */
function takes<S, M>(game: Game<S, M>, s: S, m: M): Piece[] {
  const ids: number[] = []
  for (const step of game.steps(s, m)) if (step.do === 'capture') ids.push(step.id)
  if (!ids.length) return []
  const seat = game.turn(s)
  return game.pieces(s, seat).filter((p) => p.seat !== seat && ids.includes(p.id))
}
const weigh = <S, M>(game: Playable<S, M>, taken: Piece[]): number =>
  taken.reduce((sum, p) => sum + (game.worth?.(p.kind) ?? WORTH[p.kind] ?? 1), 0)

/**
 * What the side to move gains by captures alone, when both sides take well. Where captures are free to choose, only
 * those that take back on `spot` count. That keeps it fast in chess.
 */
function exchange<S, M>(game: Playable<S, M>, s: S, spot: Cell | undefined, depth: number): number {
  if (depth === 0 || game.result(s)) return 0
  const moves = game.moves(s), seat = game.turn(s)
  const loud = game.loud ? moves.filter((m) => game.loud!(s, m)) : moves.filter((m) => takes(game, s, m).length)
  if (!loud.length) return 0
  const free = loud.length < moves.length
  let best = free ? 0 : -Infinity
  for (const m of loud) {
    if (free && !game.path(s, m).includes(spot!)) continue
    const taken = takes(game, s, m)
    if (free && !taken.some((p) => p.cell === spot)) continue
    const next = game.apply(s, m), rest = exchange(game, next, game.path(s, m).at(-1), depth - 1)
    best = Math.max(best, weigh(game, taken) + (game.turn(next) === seat ? rest : -rest))
  }
  return best
}

function threat<S, M>(game: Playable<S, M>, s: S, m: M, seat: Seat): { cells: Cell[]; loses: boolean } {
  const next = game.apply(s, m)
  if (game.result(next) || game.turn(next) === seat) return { cells: [], loses: false }
  const gained = weigh(game, takes(game, s, m)), cells = new Set<Cell>(), fatal = new Set<Cell>()
  for (const reply of game.moves(next)) {
    const then = game.apply(next, reply), over = game.result(then)
    const taken = takes(game, next, reply).filter((p) => p.seat === seat)
    if (over && over.winners.length && !over.winners.includes(seat)) {
      for (const c of taken.length ? taken.map((p) => p.cell) : over.cells ?? game.path(next, reply)) fatal.add(c)
    } else if (taken.length) {
      const rest = exchange(game, then, game.path(next, reply).at(-1), 5)
      const net = weigh(game, taken) + (game.turn(then) === seat ? -rest : rest)
      if (net - gained > 0) for (const p of taken) cells.add(p.cell)
    }
  }
  return fatal.size ? { cells: [...fatal], loses: true } : { cells: [...cells], loses: false }
}

/** Own pieces that the other side could win after this move, net of a fair exchange. Also where it could win at once. */
export function danger<S, M>(game: Game<S, M>, s: S, m: M, seat: Seat): Cell[] {
  return hazard(game, s, m, seat).cells
}

/** The danger of its own game goes first. It knows only the side to move. */
function hazard<S, M>(game: Playable<S, M>, s: S, m: M, seat: Seat): { cells: Cell[]; loses: boolean } {
  return game.danger && seat === game.turn(s) ? { cells: game.danger(s, m), loses: false } : threat(game, s, m, seat)
}

/** What level 1 warns about after this move. Null when nothing is open, or when every other move is as bad. */
export function warning<S, M>(game: Game<S, M>, s: S, m: M, seed: number): Cell[] | null {
  const seat = game.turn(s), known = game.guess ? game.guess(s, seat, seed) : s
  const cells = danger(game, known, m, seat)
  return cells.length && game.moves(s).some((x) => !danger(game, known, x, seat).length) ? cells : null
}

/** One good move for a hint, and its reason: 'wins', 'twoJumps', 'takes', 'crown', 'blocks', 'safe' or 'good'. */
export function best<S, M>(game: Game<S, M>, s: S, seed = 1, until: Until = () => false, nodes = 60_000, among?: M[]): { move: M; why: string } {
  const moves = among?.length ? among : game.moves(s)
  const thought = game.think && moves.length > 1 ? choose(game, s, 4, seed, until) : undefined
  // A move has begun and the thinker wants another one: then the shared search decides between the ways on.
  const move = moves.length === 1 ? moves[0]
    : thought && moves.find((m) => game.same(m, thought)) || deepest(game as Playable<S, M>, s, moves, seed, until, nodes, 12)
  // The reason must not give away what is hidden.
  return { move, why: reason(game, game.guess ? game.guess(s, game.turn(s), seed) : s, move) }
}

function reason<S, M>(game: Playable<S, M>, s: S, move: M): string {
  const seat = game.turn(s), over = game.result(game.apply(s, move))
  if (over?.winners.includes(seat)) return 'wins'
  const own = game.why?.(s, move)
  if (own) return own
  const taken = takes(game, s, move).length
  if (taken) return taken > 1 ? 'twoJumps' : 'takes'
  if (game.steps(s, move).some((x) => x.do === 'become' && x.seat === undefined)) return 'crown'
  if (hazard(game, s, move, seat).cells.length) return 'good'
  const others = game.moves(s).filter((m) => !game.same(m, move)).slice(0, 12).map((m) => hazard(game, s, m, seat))
  if (others.some((x) => x.loses)) return 'blocks'
  return others.filter((x) => x.cells.length).length * 2 >= Math.max(1, others.length) ? 'safe' : 'good'
}
