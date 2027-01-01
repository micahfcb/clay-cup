/** What this device remembers: one typed value in the store. */
import { CLUBS } from '../clubs.ts'
import type { GameId, Level } from '../contract.ts'
import { GAMES } from '../games.ts'
import { clean as cleanCup, type Cup, NO_CUP } from '../match/cup.ts'
import type { SavedMatch } from '../match/index.ts'

/** The first team is always a person. */
export type Team = { club: string; person: boolean }
export type Setup = { level: Level; teams: Team[] }
export type Memory = {
  settings: { music: boolean; effects: boolean; voice: boolean; flip: boolean; /** The usual chess shapes. */ classic: boolean }
  last: Partial<Record<GameId, Setup>>
  saved: Partial<Record<GameId, SavedMatch>>
  /** The lessons that were finished, by number. */
  learned: Partial<Record<GameId, number[]>>
  /** The game that was opened last. */
  game: GameId | null
  cup: Cup
  /** The last match was a cup match, so the title goes on with the cup. */
  inCup: boolean
}
export const FRESH: Memory = { settings: { music: true, effects: true, voice: true, flip: false, classic: false }, last: {}, saved: {}, learned: {}, game: null, cup: NO_CUP, inCup: false }
export const SETUP: Setup = { level: 1, teams: [{ club: 'barcelona', person: true }, { club: 'realmadrid', person: false }] }

const thing = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, any>) : {})
/** Takes whatever was stored, also by the first release, and returns something that the app can use. */
export function clean(raw: unknown): Memory {
  const m = thing(raw), s = thing(m.settings), flag = (k: keyof Memory['settings']) => (typeof s[k] === 'boolean' ? s[k] : FRESH.settings[k])
  const last: Memory['last'] = {}, learned: Memory['learned'] = {}, saved: Memory['saved'] = {}
  for (const [k, v] of Object.entries(thing(m.last))) {
    // The first release kept two clubs and a mode.
    const old = Array.isArray(v?.clubs) ? v.clubs.map((club: unknown) => ({ club, person: v.mode === 'two' })) : []
    const list: unknown[] = Array.isArray(v?.teams) ? v.teams.slice(0, 4) : old
    while (list.length < 2) list.push(SETUP.teams[list.length])
    const teams = list.map((t, i) => { const x = thing(t); return { club: CLUBS.some((c) => c.id === x.club) ? (x.club as string) : SETUP.teams[i % 2].club, person: i === 0 || x.person === true } })
    last[k as GameId] = { level: [1, 2, 3, 4].includes(v?.level) ? v.level : 1, teams }
  }
  for (const [k, v] of Object.entries(thing(m.learned))) {
    const list = Number.isInteger(v) ? Array.from({ length: Math.min(v, 30) }, (_, i) => i) : Array.isArray(v) ? v.filter((n) => Number.isInteger(n)) : []
    if (list.length) learned[k as GameId] = [...new Set(list)]
  }
  for (const [k, v] of Object.entries(thing(m.saved))) if (thing(v).v === 1 && Array.isArray(v.seats) && Array.isArray(v.moves)) saved[k as GameId] = v
  return { settings: { music: flag('music'), effects: flag('effects'), voice: flag('voice'), flip: flag('flip'), classic: flag('classic') }, last, saved, learned, game: typeof m.game === 'string' ? (m.game as GameId) : null, cup: cleanCup(m.cup, GAMES), inCup: m.inCup === true }
}
