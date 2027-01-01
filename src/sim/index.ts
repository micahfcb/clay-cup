/** All games, loaded only when somebody opens them. */
import type { Game, GameId } from '../contract.ts'

type Any = Game<any, any>
const load: Partial<Record<GameId, () => Promise<Any>>> = {
  checkers: () => import('./checkers/index.ts').then((m) => m.checkers),
  chess: () => import('./chess/index.ts').then((m) => m.chess),
  four: () => import('./four/index.ts').then((m) => m.four),
  mancala: () => import('./mancala/index.ts').then((m) => m.mancala),
  tictactoe: () => import('./tictactoe/index.ts').then((m) => m.tictactoe),
  reversi: () => import('./reversi/index.ts').then((m) => m.reversi),
  morris: () => import('./morris/index.ts').then((m) => m.morris),
  dominoes: () => import('./dominoes/index.ts').then((m) => m.dominoes),
  ludo: () => import('./ludo/index.ts').then((m) => m.ludo),
}

export async function loadGame(id: GameId): Promise<Any> {
  const open = load[id]
  if (!open) throw new Error(`Game not built yet: ${id}`)
  return open()
}
