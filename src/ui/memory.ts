/** What this device remembers: one typed value in the store. */
import { CLUBS } from '../clubs.ts'
import type { GameId, Level } from '../contract.ts'
import type { SavedMatch } from '../match/index.ts'

export type Setup = { mode: 'computer' | 'two'; level: Level; clubs: [string, string] }
export type Memory = {
  settings: { music: boolean; effects: boolean; voice: boolean; flip: boolean }
  last: Partial<Record<GameId, Setup>>
  saved: Partial<Record<GameId, SavedMatch>>
  /** Number of lessons that were finished. */
  learned: Partial<Record<GameId, number>>
  /** The game that was played last. */
  game: GameId | null
}
export const FRESH: Memory = { settings: { music: true, effects: true, voice: true, flip: false }, last: {}, saved: {}, learned: {}, game: null }
export const SETUP: Setup = { mode: 'computer', level: 1, clubs: ['barcelona', 'realmadrid'] }

const thing = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, any>) : {})
/** Takes whatever was stored and returns something that the app can use. */
export function clean(raw: unknown): Memory {
  const m = thing(raw), s = thing(m.settings), flag = (k: keyof Memory['settings']) => (typeof s[k] === 'boolean' ? s[k] : FRESH.settings[k])
  const known = (id: unknown, or: string) => (CLUBS.some((c) => c.id === id) ? (id as string) : or)
  const last: Memory['last'] = {}, learned: Memory['learned'] = {}, saved: Memory['saved'] = {}
  for (const [k, v] of Object.entries(thing(m.last))) {
    const c = Array.isArray(v?.clubs) ? v.clubs : []
    last[k as GameId] = { mode: v?.mode === 'two' ? 'two' : 'computer', level: [1, 2, 3, 4].includes(v?.level) ? v.level : 1, clubs: [known(c[0], SETUP.clubs[0]), known(c[1], SETUP.clubs[1])] }
  }
  for (const [k, v] of Object.entries(thing(m.learned))) if (Number.isInteger(v)) learned[k as GameId] = v
  for (const [k, v] of Object.entries(thing(m.saved))) if (thing(v).v === 1 && Array.isArray(v.seats) && Array.isArray(v.moves)) saved[k as GameId] = v
  return { settings: { music: flag('music'), effects: flag('effects'), voice: flag('voice'), flip: flag('flip') }, last, saved, learned, game: typeof m.game === 'string' ? (m.game as GameId) : null }
}
