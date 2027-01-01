/** All words on the screens. A line has at most four words. The second text is spoken. */
import type { GameId, Level } from '../contract.ts'

type Words = Record<string, [line: string, said: string]>
export const GAME_NAMES: Record<GameId, string> = {
  checkers: 'Checkers', chess: 'Chess', mancala: 'Mancala', dominoes: 'Dominoes', four: 'Four in a row',
  ludo: 'Ludo', reversi: 'Reversi', morris: 'Nine men’s morris', tictactoe: 'Tic-tac-toe',
}
export const LEVEL_NAMES: Record<Level, string> = { 1: 'First steps', 2: 'Easy', 3: 'Medium', 4: 'Hard' }

/** The same in every game. The names of the hints come from the shared search. */
const shared: Words = {
  board: ['The board', 'This is the board.'],
  goal: ['How to win', 'This is how you win.'],
  tapPiece: ['Tap a piece', 'Tap a piece, and I show you how it moves.'],
  lookOut: ['Look out!', 'Look out! They can take this one. Do you want to go back?'],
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
const games: Partial<Record<GameId, Words>> = {
  checkers: {
    man: ['Player', 'This is one of your players.'],
    king: ['King', 'This is a king, and it wears a crown.'],
    board: ['Checkers', 'This is checkers.'],
    goal: ['Take all their players', 'Take all their players, or leave them no way to move.'],
    manMoves: ['One step forward', 'A player goes one step forward, from corner to corner.'],
    kingMoves: ['Forward and back', 'A king goes one step, forward or back.'],
    mustJump: ['You must jump', 'When you can jump, you must jump.'],
    stepTitle: ['Step', 'Lesson one: how players step.'],
    stepSay: ['Step forward', 'Go one step forward, from corner to corner.'],
    jumpTitle: ['Jump', 'Lesson two: how to jump.'],
    jumpSay: ['Jump over them', 'Jump over a player of the other team to take it.'],
    chainTitle: ['Jump again', 'Lesson three: more jumps in one turn.'],
    chainSay: ['Keep jumping', 'After a jump, keep jumping. Find the longest way.'],
    mustJumpTitle: ['Must jump', 'Lesson four: when you must jump.'],
    mustJumpSay: ['Find the jump', 'If you can jump, you must. Find the player that can.'],
    crownTitle: ['Crown', 'Lesson five: how to get a king.'],
    crownSay: ['Reach the last row', 'Reach the last row to get a crown. Kings can also go back.'],
    matchTitle: ['Short match', 'Last lesson: a short match.'],
    matchSay: ['Now you play', 'Now you play. Take all their players.'],
    noPieces: ['All players taken', 'All the players are taken.'],
    noMoves: ['No way to move', 'There is no way to move.'],
    repetition: ['Same board, a draw', 'The same board came three times. It is a draw.'],
    quiet: ['Nobody took, a draw', 'Nobody took a player for a long time. It is a draw.'],
  },
}
const find = (game: GameId | null, key: string) => (game && games[game]?.[key]) || shared[key]
export const line = (game: GameId | null, key: string): string => find(game, key)?.[0] ?? key
export const said = (game: GameId | null, key: string): string => find(game, key)?.[1] ?? ''
