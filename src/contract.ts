/**
 * The interface between rules, match, picture, screens and sound. Change it only with the lead.
 *
 *   sim (pure rules, computer players)  ->  match (turns, undo, hints, help, saving)  ->  scene, ui, audio (show it)
 *
 * The picture follows the match and never changes it. Nothing in `sim` may touch the DOM, Three.js, Date or Math.random.
 */
export type GameId = 'checkers' | 'chess' | 'mancala' | 'dominoes' | 'four' | 'ludo' | 'reversi' | 'morris' | 'tictactoe'
export type Seat = 0 | 1 | 2 | 3
export type Level = 1 | 2 | 3 | 4
export type Player = 'person' | Level
/** A place on the board, numbered by the rules of each game. The ground of the game says where it is in the world. */
export type Cell = number

/** One thing that stands on the board. `id` stays the same for the whole match, so that the picture can move it. */
export type Piece = { id: number; kind: string; seat: Seat | null; cell: Cell; /** Hidden from the viewer, such as a domino of somebody else. */ hidden?: boolean; /** Order in a pile, 0 at the bottom. */ stack?: number }

/** What the picture and the sound play, in order. Events with the same `beat` happen together. */
export type Step = { beat: number } & (
  | { do: 'move'; id: number; to: Cell; how: 'step' | 'jump' | 'slide' | 'drop' }
  | { do: 'capture'; id: number; by?: number }
  | { do: 'become'; id: number; kind: string; seat?: Seat }
  | { do: 'add'; piece: Piece }
  | { do: 'dice'; value: number }
  | { do: 'pass'; seat: Seat }
  | { do: 'line'; cells: Cell[] }
)

export type Result = { winners: Seat[]; /** Empty `winners` is a draw. A short id, such as 'noMoves', 'mate', 'repetition'. */ why: string; /** Cells that show why: the winning line or the trap. */ cells?: Cell[] }

/** What the question mark shows for one piece, or for the board when no piece was tapped. */
export type Explain = {
  /** Key in the word list of the game, for the name and for the rule. */
  name: string; rule: string
  /** `faint`: how the piece would go if nothing stood in its way. Only for a piece that cannot move now. */
  moves: { path: Cell[]; capture?: Cell[]; faint?: boolean }[]
  /** Rules that matter right now, such as 'mustJump' or 'check', with the cells they are about. */
  now?: { rule: string; cells: Cell[] }[]
}

/** One short lesson. The coach shows `show`, then the player has to make one of `answers` from `start`, `tasks` times in a row. It cannot be lost. */
export type Lesson<S, M> = {
  id: string; /** Key in the word list. */ title: string; say: string
  tasks: {
    start: S; show?: M
    /** A line of its own for this task, instead of the one of the lesson. */
    say?: string
    /** The player has to find the right piece: nothing glows until the first wrong tap. Then this rule is said. */
    find?: string
    /** What the other side did just before `start`. It is played first, so that the reason can be seen. */
    before?: { start: S; move: M }
    /** What follows a right answer, move by move, until the point of the lesson is seen. */
    then?: (s: S) => M[]
    /** Any legal move passes when there are no answers. */ good?: (s: S, m: M) => boolean
  }[]
  /** The last lesson is a short match from this position against level 1. */
  match?: S
}

/** The rules of one game. S and M are plain JSON data. Every function is pure. */
export interface Game<S = unknown, M = unknown> {
  id: GameId
  seats: [min: number, max: number]
  start(seed: number, seats: number): S
  turn(s: S): Seat
  /** All legal moves of the side to move. A whole chain of jumps is one move. Never empty while `result` is null: a forced pass is a move. */
  moves(s: S): M[]
  apply(s: S, m: M): S
  result(s: S): Result | null
  pieces(s: S, viewer: Seat | null): Piece[]
  /** The cells to tap: first the piece (or the only cell of a drop), then each stop. */
  path(s: S, m: M): Cell[]
  /** What the picture plays for this move. After it, the board looks like `pieces(apply(s, m))`. */
  steps(s: S, m: M): Step[]
  same(a: M, b: M): boolean
  /** How good the position is for `seat`, about -1000 to 1000. Wins are handled by the search. */
  value(s: S, seat: Seat): number
  /** What `seat` may know: replaces hidden tiles and future dice by a random guess from `seed`. Games without secrets leave it out. */
  guess?(s: S, seat: Seat, seed: number): S
  explain(s: S, cell: Cell | null): Explain
  lessons: Lesson<S, M>[]
  /** A game-specific computer player, when the shared search does not fit. */
  think?(s: S, level: Level, seed: number, until: () => boolean): M
  /** Own pieces that the other side could win after this move, for the warning of level 1. The shared search has one for all games, and this one goes first. */
  danger?(s: S, m: M): Cell[]
  /** Why the same side goes on after this move, when that is a reward: a word key and the cells that show it. */
  extra?(s: S, m: M): { rule: string; cells: Cell[] } | null
}

/* ---------- The match: one object that the screens, the picture and the sound listen to ---------- */

export type Mode = 'play' | 'help' | 'lesson' | 'over'
export type MatchView = {
  game: GameId; mode: Mode; seats: { player: Player; club: string; away: boolean }[]
  turn: Seat; thinking: boolean; busy: boolean
  /** Whose hidden things are on show. Null: the curtain is closed until the next person taps. */
  viewer: Seat | null
  pieces: Piece[]
  /** Cells that can be tapped first, cells to go to now, and the piece that is lifted. */
  from: Cell[]; to: { cell: Cell; capture: boolean }[]; held: number | null
  last: Cell[]
  hint: { path: Cell[]; why: string } | null
  explain: Explain | null
  /** Level 1 only: this move leaves these pieces open. The screen offers to take it back. */
  warning: { cells: Cell[]; /** 'stalemate': the move ends a won match in a draw, and `cells` is the king that cannot move. */ why?: 'open' | 'stalemate' } | null
  /** Two people: who still has to agree to take a move back. */
  undoAsk: Seat | null
  /** The piece went its way, and now it can become one of these kinds (promotion). Answer with `pick`. */
  choose: { kinds: string[] } | null
  /** An urgent rule while a person has to move: 'check' (the king and its attackers) or 'mustJump' (the pieces that must capture). */
  alert: { rule: string; cells: Cell[] } | null
  /** Level 1, and nobody has touched the board for a while: the pieces in `from` pulse. */
  nudge: boolean
  /** The side in `turn` just earned another turn: 'extraTurn' in mancala, 'rollAgain' in ludo. */
  extra?: { rule: string; cells: Cell[] } | null
  canUndo: boolean
  lesson: { index: number; count: number; task: number; tasks: number; say: string; state: 'show' | 'try' | 'again' | 'done'; /** The short match at the end runs. Hint, undo and help work as in a match. */ free?: boolean } | null
  result: Result | null; /** What the end screen offers. */ offer: 'up' | 'down' | null
}
export type MatchEvent =
  | { type: 'view'; view: MatchView }
  | { type: 'steps'; steps: Step[]; /** Call when the picture is done. */ done: () => void }
  | { type: 'lift'; id: number } | { type: 'putBack'; id: number } | { type: 'refuse'; cell: Cell }
  | { type: 'turn'; seat: Seat } | { type: 'over'; result: Result }

export interface Match {
  readonly view: MatchView
  on(listener: (e: MatchEvent) => void): () => void
  tap(cell: Cell | null): void
  /** Dragging. `drop` with null puts the piece back. */
  grab(cell: Cell): boolean
  drop(cell: Cell | null): void
  /** Answers `view.choose`. */
  pick(kind: string): void
  undo(): void; agreeUndo(yes: boolean): void; hint(): void; help(on: boolean): void
  keepMove(): void; openCurtain(): void; nextLesson(): void; repeatLesson(): void
  again(level?: Level): void; stop(): void
}

/* ---------- The picture ---------- */

export type Side = { club: string; away: boolean }
/** Looks that cups open. They never change strength. */
export type Ball = 'clay' | 'sun' | 'marble' | 'night' | 'candy' | 'gold'
export type Dance = 'hop' | 'wave' | 'spin' | 'tower'
/** What a small picture in a menu can show. It is rendered from the models of the game. */
export type Subject = { game: GameId; kind: string; side: Side; seat?: Seat } | { emblem: string } | { /** The cup of a club. */ trophy: string; level?: Level } | { ball: Ball } | { board: GameId; sides: Side[]; /** A lesson's own position, drawn close up. */ pieces?: Piece[]; arrow?: Cell[] }
export interface Stage {
  /** Loads and prepares everything of a ground, so that nothing stutters afterwards. */
  open(game: GameId, sides: Side[], onProgress?: (part: number) => void): Promise<void>
  /** Connects a match: draws its view, plays its steps, turns touches into taps and drags. */
  follow(match: Match): () => void
  /** The camera for a menu or for play. 'title' and 'shelf' show the workshop table. */
  look(at: 'title' | 'shelf' | 'setup' | 'play' | 'over'): void
  picture(subject: Subject, size: number): Promise<string>
  /** The cup of a club on the workshop table, lifted into the light with crumbs of confetti. It stays and turns slowly until `look`. */
  celebrate?(club: string, level?: Level): Promise<void>
  /** Called with each contact and event that should sound, at the moment it is seen. */
  onSound: ((cue: Cue) => void) | null
  settings: { reducedMotion: boolean; quality: 'auto' | 'low' | 'middle' | 'high'; flip: boolean; /** The usual chess pieces instead of the players. */ classic?: boolean; ball?: Ball; dance?: Dance }
  stats(): { fps: number; calls: number; triangles: number; quality: string }
  dispose(): void
}

/* ---------- Sound ---------- */

export type Cue =
  | { cue: 'lift' | 'land' | 'jump' | 'slide' | 'squash' | 'roll' | 'crown' | 'refuse' | 'putBack' | 'dice' | 'drop' | 'flip'; weight?: number; pan?: number }
  | { cue: 'whistleStart' | 'whistleEnd' | 'crowdOoh' | 'crowdCheer' | 'win' | 'loss' | 'draw' | 'turn' | 'hint' | 'help' | 'lessonDone' | 'warn' | 'press' | 'back' | 'pick' }
export interface Sound {
  /** Call in the first tap. */
  unlock(): void
  play(cue: Cue): void
  music(place: 'menu' | GameId | null, mood?: 'calm' | 'matchPoint'): void
  say(text: string): void
  set(what: 'music' | 'effects' | 'voice', on: boolean): void
  pause(on: boolean): void
}
