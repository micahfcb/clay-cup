/** Decisions of the sound without any sound in them, so that the tests can run in Node. Pure. */
export type Switches = { music: boolean; effects: boolean; voice: boolean }

/** The output only runs when somebody can hear something. */
export const shouldRun = (s: { unlocked: boolean; hidden: boolean; on: Switches }) => s.unlocked && !s.hidden && (s.on.music || s.on.effects)

/** How loud the music is, 0 to 1. The deepest reason counts, they do not add up. */
export const musicLevel = (s: { speaking: boolean; sting: boolean; paused: boolean }) => Math.min(s.sting ? 0.18 : 1, s.speaking ? 0.3 : 1, s.paused ? 0.4 : 1)

export type Playing = { name: string; rank: number; start: number; end: number }
export const MOST = 10
/**
 * Room for one more effect? Returns the sounds to stop first, or null when the new one has to stay silent.
 * The same sound twice within 25 ms would only be louder, so the second one is left out.
 */
export function makeRoom<P extends Playing>(playing: P[], next: { name: string; rank: number; copies: number }, now: number, most = MOST): P[] | null {
  const live = playing.filter((p) => p.end > now), same = live.filter((p) => p.name === next.name)
  if (same.some((p) => now - p.start < 0.025)) return null
  const stop = same.length >= next.copies ? [same.reduce((a, b) => (b.start < a.start ? b : a))] : []
  if (live.length - stop.length >= most) {
    const weakest = live.filter((p) => !stop.includes(p)).reduce((a, b) => (b.rank < a.rank || (b.rank === a.rank && b.start < a.start) ? b : a))
    if (weakest.rank > next.rank) return null
    stop.push(weakest)
  }
  return stop
}

/** Another take than last time. `chance` is 0 to 1. */
export const nextTake = (takes: number, last: number, chance: number) => (takes < 2 ? 0 : last < 0 ? Math.floor(chance * takes) : (last + 1 + Math.floor(chance * (takes - 1))) % takes)

/** `weight`: 1 is one disc, 0.5 a small ball, 2 a king. Heavier is lower and a little louder. */
export function heavy(weight = 1): { pitch: number; gain: number } {
  const w = Math.min(3, Math.max(0.25, Number.isFinite(weight) ? weight : 1))
  return { pitch: 2 ** (-0.24 * Math.log2(w)), gain: w ** 0.35 }
}

export type VoiceLike = { name: string; lang: string; localService: boolean; default: boolean }
/** Voices that computers carry for fun. They would frighten or confuse. */
const ODD = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|junior|ralph|fred|kathy|eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley|espeak/i
const GOOD = /samantha|ava|allison|susan|karen|daniel|moira|aria|jenny|zira|natural|enhanced|premium|google/i
/** An English voice on the device itself, or null. Nothing that is said may travel over the network. */
export function chooseVoice<V extends VoiceLike>(voices: readonly V[]): V | null {
  const score = (v: V) => (/^en[-_]us/i.test(v.lang) ? 4 : 2) + (GOOD.test(v.name) ? 3 : 0) + (v.default ? 1 : 0)
  return voices.filter((v) => v.localService && /^en\b|^en[-_]/i.test(v.lang) && !ODD.test(v.name)).reduce<V | null>((best, v) => (!best || score(v) > score(best) ? v : best), null)
}
