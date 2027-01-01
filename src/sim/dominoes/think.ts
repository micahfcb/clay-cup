/** The computer player for dominoes. It sees its own hand, the line, the number of tiles elsewhere, and who drew or passed at which numbers. */
import type { Level, Seat } from '../../contract.ts'
import { mix, pick, rng } from '../rng.ts'
import { dominoes, dots, ends, held, tileOf, TILES, type DominoMove, type DominoState } from './index.ts'

type Put = Extract<DominoMove, { do: 'play' }>

/** How good a tile is at first sight: heavy ones and doubles leave early, and the own hand keeps something for the new ends. */
function sight(s: DominoState, m: Put, plan: boolean): number {
  const t = tileOf(s, m.id)
  let v = dots(t) + (t[0] === t[1] ? 4 : 0)
  if (!plan) return v
  const next = dominoes.apply(s, m), [l, r] = ends(next), rest = held(s, s.turn).filter((id) => id !== m.id)
  v += rest.filter((id) => { const x = tileOf(s, id); return x.includes(l) || x.includes(r) }).length * 2.5
  const other = next.lacks[next.turn]
  return v + (other.includes(l) ? 3 : 0) + (other.includes(r) ? 3 : 0)
}

/** One whole round played quickly in a guessed world. Returns what `me` gets: 1 for a win, 0 for a loss, parts for a tie. */
function playout(s: DominoState, me: Seat, random: () => number): number {
  const seats = s.hands.length
  const hands = s.hands.map((h) => h.filter((id) => id >= 0).map((id) => s.deck[id])), pile = s.pile.map((id) => s.deck[id])
  let [l, r] = ends(s), turn = s.turn as number, passes = 0
  for (let out = hands.findIndex((h) => !h.length); ;) {
    if (out >= 0) return out === me ? 1 : 0
    const hand = hands[turn]
    let best = -1, left = false, high = -Infinity
    for (;;) {
      for (let i = 0; i < hand.length; i++) {
        const [a, b] = TILES[hand[i]], atLeft = a === l || b === l
        if (!atLeft && a !== r && b !== r) continue
        const v = a + b + (a === b ? 4 : 0) + random() * 6
        if (v > high) { high = v; best = i; left = atLeft && ((a !== r && b !== r) || random() < 0.5) }
      }
      if (best >= 0 || !pile.length) break
      hand.push(pile.pop()!)
    }
    if (best < 0) {
      if (++passes === seats) {
        const sums = hands.map((h) => h.reduce((n, t) => n + dots(TILES[t]), 0)), least = Math.min(...sums)
        return sums[me] > least ? 0 : 1 / sums.filter((n) => n === least).length
      }
    } else {
      passes = 0
      const [a, b] = TILES[hand[best]]
      hand.splice(best, 1)
      if (left) l = a === l ? b : a
      else r = a === r ? b : a
      if (!hand.length) out = turn
    }
    turn = (turn + 1) % seats
  }
}

/** With two seats and no pile, each tile that is not in sight is in the other hand. Then the rest can be worked out. */
function solve(s: DominoState, me: Seat, alpha: number, beta: number, budget: { left: number }): number {
  const over = dominoes.result(s)
  if (over) return over.winners.length ? (over.winners.includes(me) ? 1 : 0) : 0.5
  if (--budget.left < 0) return 0.5
  const own = s.turn === me
  for (const m of dominoes.moves(s)) {
    const v = solve(dominoes.apply(s, m), me, alpha, beta, budget)
    if (own) alpha = Math.max(alpha, v)
    else beta = Math.min(beta, v)
    if (alpha >= beta) break
  }
  return own ? alpha : beta
}

/** How often a level takes any tile that fits, whether it thinks of its next tile, how badly it compares, and how many guessed rounds it plays in its head. */
const STYLE = {
  1: { slip: 0.7, plan: false, blur: 3, worlds: 0 }, 2: { slip: 0.3, plan: true, blur: 3, worlds: 0 },
  3: { slip: 0, plan: true, blur: 0, worlds: 4 }, 4: { slip: 0, plan: true, blur: 0, worlds: 260 },
}
export function think(s: DominoState, level: Level, seed: number, until: () => boolean): DominoMove {
  const all = dominoes.moves(s), random = rng(seed)
  if (all.length === 1) return all[0]
  const plays = all as Put[]
  const { slip, plan, blur, worlds } = STYLE[level]
  if (random() < slip) return pick(plays, random)
  if (!worlds) {
    const marks = plays.map((m) => sight(s, m, plan) + random() * blur)
    return plays[marks.indexOf(Math.max(...marks))]
  }

  const me = s.turn, sums = plays.map(() => 0)
  if (level === 4 && s.hands.length === 2 && !s.pile.length) {
    const world = dominoes.guess!(s, me, seed), budget = { left: 6000 }
    const marks = plays.map((m) => solve(dominoes.apply(world, m), me, 0, 1, budget) + sight(s, m, true) / 1000)
    if (budget.left >= 0) return plays[marks.indexOf(Math.max(...marks))]
  }
  for (let w = 0; w < worlds && !until(); w++) {
    const world = dominoes.guess!(s, me, mix(seed, w))
    plays.forEach((m, i) => { sums[i] += playout(dominoes.apply(world, m), me, random) })
  }
  const marks = plays.map((m, i) => sums[i] + sight(s, m, true) / 1000)
  return plays[marks.indexOf(Math.max(...marks))]
}
