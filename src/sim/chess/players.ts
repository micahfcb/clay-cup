import type { Level } from '../../contract.ts'
import { mix, rng } from '../rng.ts'
import * as e from './engine.ts'
import { open, type Move, moves, type State } from './rules.ts'

const never = () => false

/** All numbers that set the strength, as chances from 0 to 1. `noise` is in hundredths of a pawn. Tuned with 300 games for each pair. */
export const TUNE = {
  /** Level 1: sees a mate, overlooks a capture, forgets that a piece can be taken back, just wanders. */
  one: { mate: 0.3, overlook: 0.4, forget: 0.5, wander: 0.7, noise: 80 },
  /** Level 1 brings a match to its end. Far behind (`low`), it often walks into a mate in one and leaves pieces alone. Far ahead (`high`), it now and then plays to win. */
  end: { low: -900, lost: 0.7, high: 600, finish: 0.5, depth: 3 },
  /** Level 2: plays like level 1 for a move, sees a mate, overlooks the answer to a move. */
  two: { easy: 0.72, mate: 0.7, miss: 0.25, noise: 50 },
  /** Level 3: looks three plies ahead, and now and then plays like level 1. Without that, nobody who beats level 2 has a chance. */
  three: { depth: 3, easy: 0.4 },
  /** Level 4 stops here even when there is time left, so that a fast computer does not think for long. */
  four: { depth: 40, nodes: 1_500_000 },
}

/** The same state, seed and answers of `until` always give the same move. */
export function think(s: State, level: Level, seed: number, until: () => boolean = never): Move {
  const list = moves(s)
  if (list.length < 2) return list[0]
  open(s)
  const roll = rng(mix(seed, s.seen[s.seen.length - 1]))
  const all = e.legal()
  const taste = Math.floor(roll() * 2 ** 31) | 1
  const pick = (m: number) => list[all.indexOf(m)]
  if (level === 4) return pick(e.best(TUNE.four.depth, until, TUNE.four.nodes, taste).move)
  if (level === 3 && roll() >= TUNE.three.easy) return pick(e.best(TUNE.three.depth, until, Infinity, taste).move)
  if (level === 1) {
    const lead = e.judge(), t = TUNE.end
    if (lead <= t.low && roll() < t.lost) return pick(yielding(all, roll))
    if (lead >= t.high && roll() < t.finish) return pick(e.best(t.depth, until, Infinity, taste).move)
  }
  return pick(level === 2 && roll() >= TUNE.two.easy ? second(all, roll, until) : first(all, roll))
}

const top = (all: number[], score: (m: number, i: number) => number) => {
  let best = -Infinity, move = all[0]
  all.forEach((m, i) => { const s = score(m, i); if (s > best) { best = s; move = m } })
  return move
}

/** Looks at its own move only: what it takes, whether it lands on a safe square, and whether the place is good. It does not see threats against its other pieces. */
function first(all: number[], roll: () => number): number {
  const t = TUNE.one, seesMate = roll() < t.mate, wanders = roll() < t.wander
  const after = e.scores(all, 0, never)
  const still = -e.judge()
  return top(all, (m, i) => {
    if (after[i] > e.MATE - 200) return seesMate || e.promoOf(m) ? 1e6 : -1e6
    const moved = e.board[e.fromOf(m)] & 7
    const fair = e.exchange(m)
    const at = e.flagOf(m) & e.EP ? e.P : e.board[e.toOf(m)] & 7
    const gain = (at ? e.WORTH[at] : 0) + (e.promoOf(m) ? e.WORTH[e.promoOf(m)] - 100 : 0)
    if (gain && roll() < t.overlook) return -1000
    // A queen or rook is never set on an attacked square for nothing: that would look like a trick.
    const forgets = roll() < t.forget && !(fair < -300 && (moved >= e.R || !gain))
    const noise = (roll() - 0.5) * 2 * t.noise
    if (wanders) return (fair < 0 && !forgets ? fair : 0) + noise * 8
    return (forgets ? gain : fair) + (after[i] + still - gain) * 0.25 + noise
  })
}

/** A lost side that does not defend itself: a move that allows a mate at once, otherwise one that takes nothing and leaves the king little room. Never a move that ends in stalemate. */
function yielding(all: number[], roll: () => number): number {
  return top(all, (m) => {
    const takes = e.flagOf(m) & e.CAPTURE ? 1 : 0
    e.make(m)
    const replies = e.legal()
    let mates = 0, stuck = 0
    for (const reply of replies) {
      e.make(reply)
      if (!e.canMove()) { if (e.inCheck()) mates++; else stuck++ }
      e.unmake(reply)
    }
    const check = e.inCheck()
    e.unmake(m)
    return (replies.length ? 0 : -1000) + (mates ? 100 + mates : 0) - stuck * 5 - takes * 60 - (check ? 5 : 0) + roll() * 20
  })
}

/** Sees what can be taken in one move on both sides, and mates. Now and then it overlooks the answer. */
function second(all: number[], roll: () => number, until: () => boolean): number {
  const t = TUNE.two, seesMate = roll() < t.mate
  const now = e.scores(all, 0, until), next = e.scores(all, 1, until)
  return top(all, (m, i) => {
    if (now[i] > e.MATE - 200) return seesMate ? 1e6 : -1e6
    const miss = roll() < t.miss && !(e.exchange(m) < -300)
    return (miss ? now[i] : next[i]) + (roll() - 0.5) * 2 * t.noise
  })
}
