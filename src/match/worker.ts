/** Runs the computer player beside the page, so that the picture never stutters. */
import { loadGame } from '../sim/index.ts'
import { best, choose, warning } from '../sim/search.ts'
import type { Ask, Answer } from './thinker.ts'

const port = globalThis as unknown as { onmessage: ((e: MessageEvent<Ask>) => void) | null; postMessage(m: Answer): void }

port.onmessage = async ({ data: ask }) => {
  const end = performance.now() + ask.ms
  const until = () => performance.now() >= end
  try {
    const game = await loadGame(ask.game)
    if (ask.kind === 'warm') return
    if (ask.kind === 'move') port.postMessage({ id: ask.id, move: choose(game, ask.state, ask.level, ask.seed, until) })
    else if (ask.kind === 'warn') port.postMessage({ id: ask.id, cells: warning(game, ask.state, ask.move, ask.seed) })
    else {
      const { move, why } = best(game, ask.state, ask.seed, until, undefined, ask.among)
      port.postMessage({ id: ask.id, move, why })
    }
  } catch (e) {
    port.postMessage({ id: ask.id, error: String(e) })
  }
}
