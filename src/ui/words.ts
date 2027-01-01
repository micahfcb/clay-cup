/** The words that all games share. A line has at most four words. The second text is spoken. The words of one game are in lines.ts. */
import type { Ball, Dance, GameId, Level } from '../contract.ts'
import { LINES } from './lines.ts'

type Words = Record<string, [line: string, said: string]>
export const GAME_NAMES: Record<GameId, string> = {
  checkers: 'Checkers', chess: 'Chess', mancala: 'Mancala', dominoes: 'Dominoes', four: 'Four in a row',
  ludo: 'Ludo', reversi: 'Reversi', morris: 'Nine men’s morris', tictactoe: 'Tic-tac-toe',
}
export const LEVEL_NAMES: Record<Level, string> = { 1: 'First steps', 2: 'Easy', 3: 'Medium', 4: 'Hard' }

export const ROUND_NAMES = ['Quarter-final', 'Semi-final', 'Final']
export const BALL_NAMES: Record<Ball, string> = { clay: 'Clay', sun: 'Sun', marble: 'Marble', night: 'Night', candy: 'Candy', gold: 'Gold' }
export const DANCE_NAMES: Record<Dance, string> = { hop: 'Hop', wave: 'Wave', spin: 'Spin', tower: 'Tower' }

/** The same in every game. The names of the hints come from the shared search. */
const shared: Words = {
  board: ['The board', 'This is the board.'],
  goal: ['How to win', 'This is how you win.'],
  tapPiece: ['Tap a piece', 'Tap a piece, and I show you how it moves.'],
  lookOut: ['Look out!', 'Look out! They can take this one. Do you want to go back?'],
  drawAhead: ['Careful: a draw!', 'Careful! Then the king cannot move, and it is a draw. Do you want to go back?'],
  watch: ['Watch', 'Watch how it goes.'],
  tryIt: ['You do it!', 'Now you do it!'],
  tryAgain: ['Try once more', 'Good try. Once more!'],
  wellDone: ['Well done!', 'Well done!'],
  wins: ['This wins', 'This move wins the match.'],
  twoJumps: ['Takes more than one', 'This move takes more than one player.'],
  takes: ['Takes a player', 'This move takes a player.'],
  crown: ['Gets a crown', 'This move gets a crown.'],
  blocks: ['Stops their win', 'This move stops the other team from winning.'],
  safe: ['Keeps players safe', 'This move keeps your players safe.'],
  good: ['Good move', 'This is a good move.'],
  show: ['Watch', 'Watch how it goes.'],
}
/** What to tap in help, where it is not a piece. */
const tap: Partial<Record<GameId, [string, string]>> = {
  four: ['Tap a place', 'Tap a place in the goal, and I tell you about it.'],
  mancala: ['Tap a pit', 'Tap a pit, and I show you where the balls go.'],
  ludo: ['Tap a runner', 'Tap a runner or the dice, and I tell you about it.'],
  dominoes: ['Tap a tile', 'Tap a tile, and I show you where it fits.'],
  reversi: ['Tap a place', 'Tap a place on the board, and I tell you about it.'],
  tictactoe: ['Tap a place', 'Tap a place on the board, and I tell you about it.'],
}
const find = (game: GameId | null, key: string) => (game && (LINES[game]?.[key] ?? (key === 'tapPiece' ? tap[game] : undefined))) || shared[key]
export const line = (game: GameId | null, key: string): string => find(game, key)?.[0] ?? key
export const said = (game: GameId | null, key: string): string => find(game, key)?.[1] ?? ''
