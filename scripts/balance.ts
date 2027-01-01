/**
 * Plays seeded games between scripted players and the four levels, and prints a table.
 *   node scripts/balance.ts <game> [--games 300] [--nodes 30000] [--only 'level 2']
 * Two seats. The players change sides after each game. `--nodes` is the budget of level 4 for one move. Games with a
 * computer player of their own get `--ms` instead (default 60).
 */
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import type { Game, GameId, Level, Seat } from '../src/contract.ts'
import { loadGame } from '../src/sim/index.ts'
import { mix, pick, rng } from '../src/sim/rng.ts'
import { choose, danger, type Hooks } from '../src/sim/search.ts'

type Who = 'random' | 'unaware' | 'quarter' | 'warned' | 'beginner' | 'planner' | Level
type Pair = { a: Who; b: Who; want: string; low: number; high: number }
type Row = { pair: number; wins: number; draws: number; losses: number; plies: number[] }
const PAIRS: Pair[] = [
  { a: 'random', b: 1, want: 'under 25%', low: 0, high: 25 },
  { a: 'unaware', b: 1, want: 'for information', low: 0, high: 100 },
  { a: 'warned', b: 1, want: 'for information', low: 0, high: 100 },
  { a: 'quarter', b: 1, want: '45 to 60%', low: 45, high: 60 },
  { a: 'quarter', b: 2, want: 'well below level 1', low: 0, high: 35 },
  { a: 'beginner', b: 1, want: '60% or more', low: 60, high: 100 },
  { a: 'planner', b: 1, want: '85% or more', low: 85, high: 100 },
  { a: 'beginner', b: 2, want: '35 to 50%', low: 35, high: 50 },
  { a: 2, b: 1, want: '70% or more', low: 70, high: 100 },
  { a: 3, b: 2, want: '70% or more', low: 70, high: 100 },
  { a: 4, b: 3, want: '70% or more', low: 70, high: 100 },
  { a: 4, b: 1, want: '90% or more', low: 90, high: 100 },
]
const label = (w: Who): string => (typeof w === 'number' ? `level ${w}` : w)
const LONGEST = 1000

const GOAL = [6, 13, -1, -1]
const stones = (game: Game<any, any>, s: any, cells: number[]): number => game.pieces(s, null).filter((p) => cells.includes(p.cell)).length

/** Sees wins, captures (in mancala: stones won), and its own danger in `sees` of all moves. Picks any move in `wild` of them. */
const KIDS = { unaware: { wild: 0.35, sees: 0 }, quarter: { wild: 0.5, sees: 0.25 }, beginner: { wild: 0.35, sees: 1 } }
function beginner(game: Game<any, any>, s: any, random: () => number, { wild, sees }: { wild: number; sees: number }): any {
  const moves = game.moves(s), seat = game.turn(s)
  if (random() < wild) return pick(moves, random)
  const looks = sees === 1 || random() < sees
  const known = game.guess ? game.guess(s, seat, Math.floor(random() * 1e9)) : s
  let best = -Infinity, good: any[] = []
  for (const m of moves) {
    const next = game.apply(known, m), over = game.result(next), open = looks ? danger(game, known, m, seat) : []
    // Mancala counts stones, won and at risk. The others count pieces.
    const balance = game.id === 'mancala'
      ? stones(game, next, [GOAL[seat]]) - stones(game, known, [GOAL[seat]]) - stones(game, next, open)
      : game.steps(known, m).filter((x) => x.do === 'capture').length - open.length
    const score = over?.winners.includes(seat) ? 1000 : balance
    if (score > best) { best = score; good = [] }
    if (score === best) good.push(m)
  }
  return pick(good, random)
}

function move(game: Game<any, any>, who: Who, s: any, seed: number, nodes: number, ms: number): any {
  const random = rng(seed)
  if (who === 'random') return pick(game.moves(s), random)
  if (who === 'warned') {
    // The quarter player with the coach at level 1, who obeys half of the warnings.
    const m = beginner(game, s, random, KIDS.quarter), seat = game.turn(s)
    if (!danger(game, s, m, seat).length || random() < 0.5) return m
    const safe = game.moves(s).filter((x) => !danger(game, s, x, seat).length)
    return safe.length ? pick(safe, random) : m
  }
  if (who === 'unaware' || who === 'quarter' || who === 'beginner') return beginner(game, s, random, KIDS[who])
  if (who === 'planner') {
    const plain: Game<any, any> & Hooks<any, any> = { ...game, think: undefined, tune: { plies: 3, spread: 0 } }
    return choose(plain, s, 3, seed, () => false)
  }
  const end = performance.now() + ms
  return choose(game, s, who, seed, game.think ? () => performance.now() >= end : () => false, nodes)
}

async function run(id: GameId, pairs: number[], from: number, to: number, nodes: number, ms: number): Promise<Row[]> {
  const game = await loadGame(id)
  return pairs.map((pair) => {
    const { a, b } = PAIRS[pair], row: Row = { pair, wins: 0, draws: 0, losses: 0, plies: [] }
    for (let n = from; n < to; n++) {
      const seat = (n % 2) as Seat
      let s = game.start(n >> 1, 2), ply = 0
      for (; ply < LONGEST && !game.result(s); ply++) s = game.apply(s, move(game, game.turn(s) === seat ? a : b, s, mix(n, ply, pair), nodes, ms))
      const winners = game.result(s)?.winners ?? []
      if (winners.length !== 1) row.draws++
      else if (winners[0] === seat) row.wins++
      else row.losses++
      row.plies.push(ply)
    }
    return row
  })
}

if (!isMainThread) {
  const d = workerData
  parentPort!.postMessage(await run(d.id, d.pairs, d.from, d.to, d.nodes, d.ms))
} else {
  const args = process.argv.slice(2)
  const option = (name: string, other: string): string => { const i = args.indexOf(`--${name}`); return i < 0 ? other : args[i + 1] }
  const id = (args[0] && !args[0].startsWith('--') ? args[0] : 'checkers') as GameId
  const games = Number(option('games', '300')), nodes = Number(option('nodes', '30000')), ms = Number(option('ms', '60')), only = option('only', '')
  const pairs = PAIRS.map((_, i) => i).filter((i) => !only || [PAIRS[i].a, PAIRS[i].b].some((w) => label(w) === only))
  const began = performance.now(), cores = Math.max(1, Math.min(8, availableParallelism() - 2)), size = Math.ceil(games / cores / 2) * 2
  const jobs: Promise<Row[]>[] = []
  for (let from = 0; from < games; from += size) {
    jobs.push(new Promise((yes, no) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { id, pairs, from, to: Math.min(games, from + size), nodes, ms } })
      w.on('message', yes); w.on('error', no)
    }))
  }
  const parts = (await Promise.all(jobs)).flat()
  const percent = (n: number): string => `${((n / games) * 100).toFixed(0)}%`
  console.log(`# ${id}: ${games} games for each pair, level 4 with ${nodes} nodes\n`)
  console.log('| First | Against | Wins | Draws | Losses | Target | | Moves, median | Longest |')
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |')
  for (const i of pairs) {
    const rows = parts.filter((r) => r.pair === i), sum = (f: (r: Row) => number) => rows.reduce((n, r) => n + f(r), 0)
    const plies = rows.flatMap((r) => r.plies).sort((x, y) => x - y), wins = sum((r) => r.wins), p = PAIRS[i]
    const rate = (wins / games) * 100, ok = rate >= p.low && rate <= p.high
    console.log(`| ${label(p.a)} | ${label(p.b)} | ${percent(wins)} | ${percent(sum((r) => r.draws))} | ${percent(sum((r) => r.losses))} | ${p.want} | ${ok ? 'ok' : 'MISS'} | ${plies[plies.length >> 1]} | ${plies[plies.length - 1]} |`)
  }
  console.log(`\n${((performance.now() - began) / 1000).toFixed(0)} s`)
}
