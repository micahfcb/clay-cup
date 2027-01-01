/**
 * The cup run: quarter-final, semi-final and final against three rival clubs. Before each match the player picks one of
 * two games. Only a win leads on, and nothing that was reached goes away. Pure: every function returns new data.
 */
import { CLUBS } from '../clubs.ts'
import type { Ball, Dance, GameId, Level, Result } from '../contract.ts'
import { mix, rng } from '../sim/rng.ts'
import type { SavedMatch, SeatSetup } from './index.ts'

export const ROUNDS = 3
export type Run = {
  club: string; level: Level; rivals: string[]
  /** 0 quarter-final, 1 semi-final, 2 final. */
  round: number
  /** Games that were won in this run. They are not offered again. */
  won: GameId[]
  /** The two games to pick from now. One game when there is no other. */
  offer: GameId[]
  /** The match under way, apart from the saved match of the same game on the shelf. `saved` is null before the first save. */
  match: { game: GameId; saved: SavedMatch | null } | null
  seed: number; /** How many offers were made. */ draws: number
}
export type Cup = {
  v: 1; run: Run | null
  /** Cups for each club, and the level of the best one. */
  cups: Record<string, { count: number; level: Level }>
  ball: Ball; dance: Dance
}
export type Look = { ball: Ball } | { dance: Dance }
/** What a result leads to. `look` is what a cup opened, or null when everything is open. */
export type News = { to: 'again' } | { to: 'next'; round: number } | { to: 'cup'; club: string; level: Level; look: Look | null }

export const NO_CUP: Cup = { v: 1, run: null, cups: {}, ball: 'clay', dance: 'hop' }
/** One opens with each cup, in this order. */
export const LOOKS: Look[] = [{ ball: 'sun' }, { dance: 'wave' }, { ball: 'marble' }, { dance: 'spin' }, { ball: 'night' }, { ball: 'candy' }, { dance: 'tower' }, { ball: 'gold' }]
const SHORT: GameId[] = ['tictactoe', 'four', 'mancala', 'reversi']

/** Two games for the next match. A rule steps back when no pair fits it. */
function offer(run: Run, games: readonly GameId[], before: readonly GameId[]): GameId[] {
  const fresh = games.filter((g) => !run.won.includes(g)), pool = fresh.length ? fresh : [...games]
  if (pool.length < 2) return pool
  let pairs = pool.flatMap((a, i) => pool.slice(i + 1).map((b) => [a, b]))
  const prefer = (rule: (p: GameId[]) => boolean) => { const left = pairs.filter(rule); if (left.length) pairs = left }
  if (run.round === 0) prefer((p) => p.some((g) => SHORT.includes(g)))
  prefer((p) => !p.every((g) => before.includes(g)))
  const random = rng(mix(run.seed, run.draws, 11)), pair = pairs[Math.floor(random() * pairs.length)]
  return random() < 0.5 ? pair : [pair[1], pair[0]]
}
const offered = (run: Run, games: readonly GameId[]): Run => { const next = { ...run, match: null, draws: run.draws + 1 }; return { ...next, offer: offer(next, games, run.offer) } }

function rivalsOf(club: string, seed: number): string[] {
  const random = rng(mix(seed, 5)), left = CLUBS.map((c) => c.id).filter((id) => id !== club)
  return Array.from({ length: ROUNDS }, () => left.splice(Math.floor(random() * left.length), 1)[0])
}

/** Starts a run. A run that is under way ends without a cup. */
export function start(cup: Cup, club: string, level: Level, games: readonly GameId[], seed: number): Cup {
  const run: Run = { club, level, rivals: rivalsOf(club, seed), round: 0, won: [], offer: [], match: null, seed, draws: 0 }
  return { ...cup, run: offered(run, games) }
}
/** Gives the run up. Cups and looks stay. */
export const stop = (cup: Cup): Cup => ({ ...cup, run: null })

/** Takes one of the two offered games. Nothing happens while a match is open. */
export function pick(cup: Cup, game: GameId): Cup {
  const { run } = cup
  return run && !run.match && run.offer.includes(game) ? { ...cup, run: { ...run, match: { game, saved: null } } } : cup
}
/** The seats for `createMatch`. The player is seat 0. */
export const seats = (run: Run): SeatSetup[] =>
  [{ player: 'person', club: run.club, away: false }, { player: run.level, club: run.rivals[run.round], away: false }]

/** For the `save` of `createMatch`: keeps the open cup match. */
export function keep(cup: Cup, saved: SavedMatch): Cup {
  const { run } = cup
  return run?.match && run.match.game === saved.game ? { ...cup, run: { ...run, match: { ...run.match, saved } } } : cup
}

/** The end of the open match. Null gives it up, which counts like a loss. A second call changes nothing. */
export function result(cup: Cup, end: Result | null, games: readonly GameId[]): { cup: Cup; news: News | null } {
  const { run } = cup
  if (!run?.match) return { cup, news: null }
  // A shared win is a draw, and a draw is the same round again.
  const won = end?.winners.length === 1 && end.winners[0] === 0
  if (!won) return { cup: { ...cup, run: offered(run, games) }, news: { to: 'again' } }
  if (run.round + 1 < ROUNDS) {
    const round = run.round + 1
    return { cup: { ...cup, run: offered({ ...run, round, won: [...run.won, run.match.game] }, games) }, news: { to: 'next', round } }
  }
  const old = cup.cups[run.club], level = Math.max(run.level, old?.level ?? 1) as Level
  const cups = { ...cup.cups, [run.club]: { count: (old?.count ?? 0) + 1, level } }
  return { cup: { ...cup, run: null, cups }, news: { to: 'cup', club: run.club, level: run.level, look: LOOKS[total(cup)] ?? null } }
}

/** All cups of all clubs. */
export const total = (cup: Cup): number => Object.values(cup.cups).reduce((n, c) => n + c.count, 0)

/** The looks that can be chosen. */
export function unlocked(cup: Cup): { balls: Ball[]; dances: Dance[] } {
  const open = LOOKS.slice(0, total(cup))
  return {
    balls: ['clay', ...open.flatMap((l) => ('ball' in l ? [l.ball] : []))],
    dances: ['hop', ...open.flatMap((l) => ('dance' in l ? [l.dance] : []))],
  }
}
/** Chooses a look, if it is open. */
export function wear(cup: Cup, look: Look): Cup {
  const { balls, dances } = unlocked(cup)
  if ('ball' in look) return balls.includes(look.ball) ? { ...cup, ball: look.ball } : cup
  return dances.includes(look.dance) ? { ...cup, dance: look.dance } : cup
}

const thing = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, any>) : {})
const isClub = (v: unknown): v is string => CLUBS.some((c) => c.id === v)
const isLevel = (v: unknown): v is Level => v === 1 || v === 2 || v === 3 || v === 4
const whole = (v: unknown, most: number): number => (Number.isInteger(v) && (v as number) >= 0 ? Math.min(v as number, most) : 0)

/** Takes whatever was stored and returns something that works. Cups and rounds survive as far as they can be read. */
export function clean(raw: unknown, games: readonly GameId[]): Cup {
  const c = thing(raw), cups: Cup['cups'] = {}
  for (const [id, v] of Object.entries(thing(c.cups))) {
    const count = whole(thing(v).count, 9999)
    if (isClub(id) && count) cups[id] = { count, level: isLevel(v.level) ? v.level : 1 }
  }
  let cup: Cup = { ...NO_CUP, cups, run: cleanRun(c.run, games) }
  const { balls, dances } = unlocked(cup)
  if (balls.includes(c.ball)) cup = { ...cup, ball: c.ball }
  if (dances.includes(c.dance)) cup = { ...cup, dance: c.dance }
  return cup
}

function cleanRun(raw: unknown, games: readonly GameId[]): Run | null {
  const r = thing(raw), known = (v: unknown): GameId[] => (Array.isArray(v) ? [...new Set(v.filter((g) => games.includes(g)))] : [])
  if (!isClub(r.club) || !isLevel(r.level) || !games.length) return null
  const seed = Number.isFinite(r.seed) ? Number(r.seed) : 1
  const rivals: string[] = Array.isArray(r.rivals) ? r.rivals : []
  const right = rivals.length === ROUNDS && rivals.every((id) => isClub(id) && id !== r.club) && new Set(rivals).size === ROUNDS
  const m = thing(r.match), s = thing(m.saved)
  const saved = s.v === 1 && s.game === m.game && Array.isArray(s.seats) && s.seats.length === 2 && Array.isArray(s.moves) ? (s as SavedMatch) : null
  const run: Run = {
    club: r.club, level: r.level, rivals: right ? rivals : rivalsOf(r.club, seed), round: whole(r.round, ROUNDS - 1), won: known(r.won),
    offer: known(r.offer).slice(0, 2), match: games.includes(m.game) ? { game: m.game, saved } : null, seed, draws: whole(r.draws, 1e9),
  }
  // An offer with a game that is gone is made again.
  const usable = run.offer.length === Math.min(2, games.length) && (run.match || !run.offer.some((g) => run.won.includes(g)) || games.every((g) => run.won.includes(g)))
  return usable || run.match ? run : offered(run, games)
}
