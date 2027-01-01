import type { Cell, Game, GameId, Level } from '../contract.ts'
import { best, choose, warning } from '../sim/search.ts'

/** The computer player as the match sees it. Tests put their own in its place. */
export interface Thinker {
  /** Called once when the match opens, so that the first answer is not late. */
  warm(): void
  move(state: unknown, level: Level, seed: number, ms: number): Promise<unknown>
  hint(state: unknown, seed: number, ms: number, among?: unknown[]): Promise<{ move: unknown; why: string }>
  /** The cells that level 1 warns about after this move, or null. */
  warn(state: unknown, move: unknown, seed: number): Promise<Cell[] | null>
  /** Drops all open questions. Their promises stay open for good. */
  stop(): void
  /** The match is over for good: nothing may stay behind. */
  close?(): void
}

export type Ask = { id: number; game: GameId; ms: number } & (
  | { kind: 'warm' }
  | { kind: 'move'; state: unknown; level: Level; seed: number }
  | { kind: 'warn'; state: unknown; move: unknown; seed: number }
  | { kind: 'hint'; state: unknown; seed: number; among?: unknown[] }
)
export type Answer = { id: number; move?: unknown; why?: string; cells?: Cell[] | null; error?: string }

/** Thinks in a Web Worker. Without one (Node, very old browsers), it thinks in place with a small budget. */
export function createThinker(game: Game<any, any>): Thinker {
  return typeof Worker === 'undefined' ? inPlace(game) : inWorker(game.id)
}

function inWorker(game: GameId): Thinker {
  type Open = { yes: (a: Answer) => void; no: (e: Error) => void }
  let worker: Worker | null = null, count = 0
  const open = new Map<number, Open>()
  const fail = (why: string) => {
    worker?.terminate(); worker = null
    const all = [...open.values()]
    open.clear()
    for (const o of all) o.no(new Error(why))
  }
  const ready = (): Worker => {
    if (worker) return worker
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      const o = open.get(data.id)
      open.delete(data.id)
      if (data.error) o?.no(new Error(data.error))
      else o?.yes(data)
    }
    worker.onerror = (e) => fail(e.message || 'worker failed')
    return worker
  }
  const ask = (build: (id: number) => Ask) => new Promise<Answer>((yes, no) => {
    const id = ++count
    open.set(id, { yes, no })
    try { ready().postMessage(build(id)) } catch (e) { open.delete(id); no(e as Error) }
  })
  return {
    warm() { try { ready().postMessage({ id: 0, kind: 'warm', game, ms: 0 } satisfies Ask) } catch { /* the match has a move of its own */ } },
    move: (state, level, seed, ms) => ask((id) => ({ id, kind: 'move', game, state, level, seed, ms })).then((a) => a.move),
    hint: (state, seed, ms, among) => ask((id) => ({ id, kind: 'hint', game, state, seed, ms, among })).then((a) => ({ move: a.move, why: a.why ?? 'good' })),
    warn: (state, move, seed) => ask((id) => ({ id, kind: 'warn', game, state, move, seed, ms: 0 })).then((a) => a.cells ?? null),
    stop() {
      // A search cannot be interrupted from outside, so a busy worker goes.
      if (!open.size) return
      open.clear()
      worker?.terminate(); worker = null
    },
    close() { open.clear(); worker?.terminate(); worker = null },
  }
}

function inPlace(game: Game<any, any>): Thinker {
  const until = (ms: number) => { const end = performance.now() + Math.min(ms, 250); return () => performance.now() >= end }
  return {
    warm() {},
    async move(state, level, seed, ms) { return choose(game, state, level, seed, until(ms)) },
    async hint(state, seed, ms, among) { return best(game, state, seed, until(ms), undefined, among) },
    async warn(state, move, seed) { return warning(game, state, move, seed) },
    stop() {},
  }
}
