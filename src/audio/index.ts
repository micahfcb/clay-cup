/**
 * The sound of Clay Cup. Everything is made in code: no files, no packages.
 *
 * - `weight` of a cue: 1 is one disc (the default), 0.5 a small ball, 2 a king. `pan`: -1 left to 1 right.
 * - Call `unlock()` in the first tap. It may be called again at any time.
 * - Hiding the page stops the sound by itself. `pause(true)` is for the pause screen: the music steps back,
 *   a spoken line stops, and the buttons still sound.
 * - `music(place)` fades to another place. The same place with another mood keeps the piece running.
 */
import type { Cue, GameId, Sound } from '../contract.ts'
import { EFFECTS, effect, takeId, type CueName } from './effects.ts'
import { Mixer, toBuffer } from './mixer.ts'
import { Player } from './player.ts'
import { heavy, makeRoom, musicLevel, nextTake, shouldRun, type Playing, type Switches } from './rules.ts'
import { Speaker } from './speaker.ts'

export type { Sound } from '../contract.ts'

const NAMES = Object.keys(EFFECTS) as CueName[]
/** What is heard first is made first, then the music, then the rest. */
const FIRST: CueName[] = ['press', 'lift', 'land', 'jump', 'squash', 'refuse', 'putBack', 'roll', 'pick', 'back', 'turn', 'whistleStart']
const STINGS: Partial<Record<CueName, number>> = { win: 2.6, loss: 2.3, draw: 2.1, whistleStart: 0.7, whistleEnd: 1.4, lessonDone: 1.2 }

export function createSound(): Sound {
  const on: Switches = { music: true, effects: true, voice: true }
  const takes = new Map<string, AudioBuffer>(), last = new Map<CueName, number>()
  let ctx: AudioContext | null = null, mixer: Mixer | null = null
  let unlocked = false, paused = false, talking = false, stingUntil = 0, level = 1
  let playing: (Playing & { stop: () => void })[] = []
  const player = new Player()
  const speaker = new Speaker((t) => { talking = t; duck() })

  /* ---------- Takes: made in small portions while nothing else happens ---------- */
  const take = (name: CueName, index: number): AudioBuffer => {
    const id = takeId(name, index, player.key)
    let buffer = takes.get(id)
    if (!buffer) takes.set(id, (buffer = toBuffer(effect(name, index, player.key))))
    return buffer
  }
  let preparing = false
  const portion = (work: (left: () => number) => void) => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback((d) => work(() => d.timeRemaining()), { timeout: 250 })
    else { const end = performance.now() + 8; setTimeout(() => work(() => end + 30 - performance.now()), 30) }
  }
  /** One more take of these effects. False when all are there. */
  const makeOne = (names: CueName[]) => {
    for (const name of names) for (let i = 0; i < EFFECTS[name].takes; i++) if (!takes.has(takeId(name, i, player.key))) { take(name, i); return true }
    return false
  }
  const prepare = () => {
    if (preparing) return
    preparing = true
    const next = (left: () => number) => {
      // At least one piece of work each time, and more while the picture has nothing to do.
      do if (!(makeOne(FIRST) || player.prepare() || makeOne(NAMES))) { preparing = false; return } while (left() > 6)
      portion(next)
    }
    portion(next)
  }
  prepare()

  /* ---------- Output: starts in a tap, sleeps when nobody can hear it ---------- */
  const hidden = () => typeof document !== 'undefined' && document.hidden
  const build = () => {
    ctx = new AudioContext({ latencyHint: 'interactive' })
    mixer = new Mixer(ctx)
    playing = []; level = 1; stingUntil = 0
    mixer.switch('music', on.music); mixer.switch('effects', on.effects)
    player.connect(ctx, mixer.tunes)
    duck()
  }
  let check: ReturnType<typeof setTimeout> | undefined
  const settle = () => {
    if (!ctx) return
    clearTimeout(check)
    const run = shouldRun({ unlocked, hidden: hidden(), on })
    player.run(run && on.music)
    if (!run) { if (ctx.state === 'running') void ctx.suspend().catch(() => {}); return }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    // After a call or another app the clock can stand still although the output says that it runs.
    const mine = ctx, before = ctx.currentTime
    check = setTimeout(() => {
      if (mine !== ctx || mine.state !== 'running' || mine.currentTime > before || hidden()) return
      void mine.close().catch(() => {})
      build(); settle()
    }, 900)
  }
  const wake = () => { if (unlocked && !hidden() && ctx && ctx.state !== 'running') settle(); speaker.unlock() }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (hidden()) speaker.stop(); settle() })

  function duck() {
    if (!ctx || !mixer) return
    const goal = musicLevel({ speaking: talking, sting: ctx.currentTime < stingUntil, paused })
    if (goal === level) return
    mixer.duck(goal, goal < level)
    level = goal
  }
  player.onTick = duck

  return {
    unlock() {
      if (typeof AudioContext === 'undefined') return
      if (!unlocked) {
        unlocked = true
        // Play although the silent switch of an iPad is on.
        const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
        if (session) { try { session.type = 'playback' } catch { /* older systems keep their own rule */ } }
        build()
        // Some devices accept only the end of a touch, or take the sound away for a call. Each later tap tries again.
        for (const type of ['touchend', 'pointerup', 'click', 'keydown']) window.addEventListener(type, wake, { capture: true, passive: true })
      }
      settle(); speaker.unlock()
    },
    play(cue: Cue) {
      if (!ctx || !mixer || !on.effects || hidden()) return
      const recipe = EFFECTS[cue.cue], now = ctx.currentTime
      const stop = makeRoom(playing, { name: cue.cue, rank: recipe.rank, copies: recipe.copies }, now)
      if (!stop) return
      for (const p of stop) p.stop()
      playing = playing.filter((p) => p.end > now && !stop.includes(p))
      const index = nextTake(recipe.takes, last.get(cue.cue) ?? -1, Math.random())
      last.set(cue.cue, index)
      const { pitch, gain } = heavy('weight' in cue ? cue.weight : 1)
      const drift = recipe.drift * (Math.random() * 2 - 1), loud = recipe.drift ? 0.92 + 0.14 * Math.random() : 1
      const sound = mixer.play(take(cue.cue, index), { rate: pitch * 2 ** (drift / 12), gain: gain * loud, pan: 'pan' in cue ? cue.pan : 0 })
      playing.push({ name: cue.cue, rank: recipe.rank, start: now, ...sound })
      const sting = STINGS[cue.cue]
      if (sting) { stingUntil = now + sting; duck() }
    },
    music(place: 'menu' | GameId | null, mood: 'calm' | 'matchPoint' = 'calm') {
      const key = player.key
      player.go(place, mood)
      if (player.key !== key) for (const id of takes.keys()) if (id.includes('@') && id !== takeId(id.split(':')[0] as CueName, 0, player.key)) takes.delete(id)
      prepare()
    },
    say(text: string) { if (on.voice && !hidden()) speaker.say(text) },
    set(what, value) {
      on[what] = value
      if (what === 'voice') { if (!value) speaker.stop() } else mixer?.switch(what, value)
      settle()
    },
    pause(value: boolean) { paused = value; if (value) speaker.stop(); duck() },
  }
}
