/**
 * All effects as recipes. `effect(cue, take, tonic)` renders one take, 32,000 samples per second. Pure.
 * Body tones sit at 180 to 700 Hz, because a small tablet plays almost nothing below that.
 */
import type { Cue } from '../contract.ts'
import { note, type Instrument } from './instruments.ts'
import { RATE, add, canvas, filter, finish, hertz, noise, random, room, squelch, tone, warm } from './synth.ts'

export type CueName = Cue['cue']
type Recipe = {
  takes: number; /** Highest sample, in decibels below full scale. Set with the numbers of the dev page. */ peak: number
  /** Plays notes of the current key, so it is rendered for each key. */ tuned?: boolean
  /** 3 is never cut off, 1 is dropped first when a tablet has too much to play. */ rank: 1 | 2 | 3
  /** Most copies at a time. */ copies: number
  /** Change of pitch at each play, in semitones. */ drift: number
  make(take: number, tonic: number, r: () => number): Float32Array
}

const phrase = (out: Float32Array, tonic: number, notes: [Instrument, number, number, number][]) => { for (const [instrument, step, at, level] of notes) add(out, note(instrument, tonic + step), level, at) }

/** A piece of clay meets a board. Lands, put-backs and drops share it, so that they belong together. */
function thump(out: Float32Array, at: number, pitch: number, size: number, r: () => number, mix = { click: 1, body: 1, tail: 1 }) {
  noise(out, { at, pass: 'high', from: 2600, attack: 0.0005, decay: 0.016, level: 0.26 * mix.click * size, seed: r() })
  noise(out, { at, pass: 'band', from: 1650 * pitch, to: 950, q: 1.2, decay: 0.05, level: 0.62 * mix.click * size, seed: r() })
  tone(out, { at, from: 490 * pitch, to: 222 * pitch, glide: 0.065, decay: 0.21, attack: 0.0015, level: 0.8 * mix.body * size, drive: 1.8 })
  tone(out, { at, from: 655 * pitch, to: 560 * pitch, decay: 0.075, level: 0.26 * mix.body * size })
  tone(out, { at: at + 0.004, from: 296 * pitch, decay: 0.2, level: 0.26 * mix.body * size, wave: 'triangle' }) // the board answers
  noise(out, { at: at + 0.006, pass: 'band', from: 1050 * pitch, to: 470, glide: 0.12, q: 0.9, attack: 0.012, decay: 0.18, level: 0.7 * mix.tail * size, seed: r() }) // the clay gives way
  squelch(out, { at: at + 0.022, span: 0.06, count: 3, low: 520, high: 950, level: 0.07 * mix.tail * size, r })
}

function knock(out: Float32Array, at: number, f: number, level: number, r: () => number) {
  tone(out, { at, from: f * 1.06, to: f, glide: 0.02, decay: 0.1, level: 0.7 * level, drive: 1.3 })
  tone(out, { at, from: f * 2.57, decay: 0.045, level: 0.3 * level })
  noise(out, { at, pass: 'band', from: 1900, q: 1, decay: 0.014, level: 0.5 * level, seed: r() })
}

function whistle(blows: [number, number][], length: number): Float32Array {
  const air = canvas(length), out = canvas(length), r = random(31)
  for (const [at, long] of blows) {
    const start = Math.round(at * RATE), count = Math.round((long + 0.06) * RATE)
    let a = 0, b = 0
    for (let i = 0; i < count; i++) {
      const t = i / RATE, level = Math.min(1, t / 0.014) * (t > long ? Math.max(0, 1 - (t - long) / 0.06) : 1)
      const pea = Math.sin(2 * Math.PI * 31 * t + 0.6 * Math.sin(2 * Math.PI * 4.3 * t)) // the ball that rattles inside
      const rise = 1 - 0.09 * Math.exp(-t / 0.018)
      a += ((2380 + 55 * pea) * rise) / RATE; b += ((2525 + 48 * pea) * rise) / RATE
      out[start + i] += level * (0.62 + 0.38 * pea) * (0.55 * Math.sin(2 * Math.PI * a) + 0.38 * Math.sin(2 * Math.PI * b))
    }
    noise(air, { at, pass: 'band', from: 2500, q: 2.2, attack: 0.012, hold: long - 0.02, decay: 0.07, level: 0.5, seed: r() })
  }
  add(out, air)
  room(out, 0.3, 0.9, 3000)
  return out
}

/** Many far voices on one vowel. Each voice has its own start, pitch and glide. */
function crowd(seconds: number, voices: number, r: () => number, o: { spread: number; attack: number; fall: number; pitch: [number, number, number]; vowel: [number, number, number][]; breath: number }): Float32Array {
  const raw = canvas(seconds), out = canvas(seconds)
  for (let v = 0; v < voices; v++) {
    const base = 125 * 2 ** (r() * 1.35), at = r() * r() * o.spread, start = Math.floor(at * RATE), wobble = 4 + r() * 2, loud = 0.4 + 0.6 * r(), long = (seconds - at) * (0.75 + 0.25 * r())
    let p = r()
    for (let i = start, n = Math.min(raw.length, start + Math.floor(long * RATE)); i < n; i++) {
      const t = (i - start) / RATE, part = t / long
      const bend = part < 0.3 ? o.pitch[0] + ((o.pitch[1] - o.pitch[0]) * part) / 0.3 : o.pitch[1] + ((o.pitch[2] - o.pitch[1]) * (part - 0.3)) / 0.7
      p += (base * bend * (1 + 0.012 * Math.sin(wobble * 6.283 * t))) / RATE
      p -= Math.floor(p)
      raw[i] += loud * (p * 2 - 1) * Math.min(1, t / o.attack) * (1 - part) ** o.fall
    }
  }
  noise(raw, { pass: 'band', from: 900, q: 0.5, attack: o.attack * 2, hold: seconds * 0.15, decay: seconds * 0.9, level: o.breath * Math.sqrt(voices), seed: r() })
  for (const [f, q, level] of o.vowel) add(out, filter(raw, 'band', f, q), level)
  room(out, 0.45, 1.3, 1900)
  return filter(out, 'low', 2600) // far away
}

const PITCH = [1, 0.945, 1.055, 0.975, 1.09]
const button = (pitch: number, r: () => number) => {
  const out = canvas(0.16)
  noise(out, { pass: 'band', from: 2300 * pitch, q: 0.9, decay: 0.012, level: 0.5, seed: r() })
  tone(out, { from: 760 * pitch, to: 470 * pitch, glide: 0.035, decay: 0.07, level: 0.55 })
  noise(out, { at: 0.006, pass: 'band', from: 1000 * pitch, to: 650, q: 1, attack: 0.006, decay: 0.07, level: 0.4, seed: r() })
  return out
}

export const EFFECTS: Record<CueName, Recipe> = {
  /* ---------- Pieces ---------- */
  land: { takes: 5, peak: -5, rank: 3, copies: 4, drift: 0.35, make(take, _, r) {
    const out = canvas(0.6)
    thump(out, 0, PITCH[take], 1, r, [{ click: 1, body: 1, tail: 1 }, { click: 0.75, body: 1.08, tail: 0.95 }, { click: 1.1, body: 0.94, tail: 1.1 }, { click: 0.85, body: 1, tail: 1.2 }, { click: 1, body: 1.05, tail: 0.8 }][take])
    warm(out, 2.2)
    room(out, 0.16, 0.5)
    return out
  } },
  lift: { takes: 4, peak: -9, rank: 3, copies: 2, drift: 0.5, make(take, _, r) { // the clay lets go of the board
    const out = canvas(0.3), p = PITCH[take]
    noise(out, { pass: 'band', from: 700 * p, to: 1900 * p, glide: 0.07, q: 1.4, attack: 0.008, decay: 0.09, level: 0.6, seed: r() })
    tone(out, { at: 0.004, from: 350 * p, to: 720 * p, glide: 0.06, attack: 0.006, decay: 0.11, level: 0.55 })
    squelch(out, { at: 0.01, span: 0.05, count: 3 + (take % 2), low: 700, high: 1500, level: 0.16, r })
    noise(out, { at: 0.03, pass: 'high', from: 2400, decay: 0.012, level: 0.16, seed: r() })
    warm(out, 1.6)
    room(out, 0.1, 0.3)
    return out
  } },
  putBack: { takes: 3, peak: -9, rank: 2, copies: 2, drift: 0.4, make(take, _, r) {
    const out = canvas(0.45)
    thump(out, 0, PITCH[take] * 1.14, 0.8, r, { click: 0.5, body: 0.85, tail: 1.1 })
    warm(out, 2)
    room(out, 0.1, 0.35)
    return out
  } },
  jump: { takes: 4, peak: -10, rank: 2, copies: 2, drift: 0.5, make(take, _, r) {
    const out = canvas(0.45), p = PITCH[take]
    squelch(out, { at: 0, span: 0.03, count: 3, low: 480, high: 900, level: 0.22, r })
    tone(out, { from: 330 * p, to: 840 * p, glide: 0.15, attack: 0.012, decay: 0.24, level: 0.5, wave: 'triangle' })
    noise(out, { pass: 'band', from: 480 * p, to: 1700 * p, glide: 0.2, q: 1.1, attack: 0.05, decay: 0.24, level: 0.75, seed: r() })
    warm(out, 1.4)
    room(out, 0.12, 0.35)
    return out
  } },
  slide: { takes: 3, peak: -12, rank: 2, copies: 2, drift: 0.4, make(take, _, r) { // clay drags over paint, in tiny steps
    const out = canvas(0.42), drag = canvas(0.42), p = PITCH[take]
    noise(drag, { pass: 'band', from: 850 * p, to: 1350 * p, q: 0.8, attack: 0.05, hold: 0.13, decay: 0.2, level: 1, seed: r() })
    let bump = 1
    for (let i = 0; i < drag.length; i++) { if (i % 300 === 0) bump = 0.45 + 0.55 * r(); out[i] = drag[i] * bump }
    const soft = filter(out, 'low', 2600)
    tone(soft, { from: 190 * p, to: 240 * p, attack: 0.05, hold: 0.1, decay: 0.2, level: 0.12, drive: 2 })
    return soft
  } },
  squash: { takes: 4, peak: -7, rank: 3, copies: 3, drift: 0.5, make(take, _, r) { // a disc becomes a ball
    const out = canvas(0.75), p = PITCH[take], wet = canvas(0.75)
    thump(out, 0, 0.86 * p, 0.75, r, { click: 0.8, body: 1, tail: 0.8 })
    noise(wet, { at: 0.02, pass: 'band', from: 480 * p, to: 1500 * p, glide: 0.16, q: 2.4, attack: 0.02, hold: 0.05, decay: 0.2, level: 1.2, seed: r() })
    noise(wet, { at: 0.17, pass: 'band', from: 1300 * p, to: 420 * p, glide: 0.2, q: 2.2, attack: 0.03, decay: 0.26, level: 1, seed: r() })
    add(out, wet)
    squelch(out, { at: 0.03, span: 0.34, count: 11 + take, low: 380, high: 1250, level: 0.24, r })
    tone(out, { at: 0.05, from: 250 * p, to: 410 * p, glide: 0.14, attack: 0.02, decay: 0.22, level: 0.28, drive: 2 })
    warm(out, 1.8)
    room(out, 0.12, 0.4)
    return out
  } },
  roll: { takes: 3, peak: -11, rank: 1, copies: 2, drift: 0.5, make(take, _, r) { // an uneven ball: small thuds that come closer
    const out = canvas(1.15), p = PITCH[take]
    let at = 0, gap = 0.125
    for (let i = 0; at < 0.85; i++) {
      const level = 0.75 * (1 - at / 1.05) * (i % 2 ? 0.7 : 1)
      tone(out, { at, from: 330 * p * (1 + 0.1 * r()), to: 225 * p, glide: 0.03, decay: 0.08, level, drive: 1.5 })
      noise(out, { at, pass: 'band', from: 900, to: 600, q: 1, attack: 0.006, decay: 0.07, level: level * 0.6, seed: r() })
      at += gap * (0.92 + 0.16 * r()); gap = Math.max(0.055, gap * 0.91)
    }
    noise(out, { pass: 'band', from: 520, to: 330, q: 0.7, attack: 0.04, hold: 0.35, decay: 0.7, level: 0.35, seed: r() })
    room(out, 0.1, 0.35)
    return out
  } },
  drop: { takes: 3, peak: -5, rank: 3, copies: 3, drift: 0.35, make(take, _, r) { // falls, hits wood, settles
    const out = canvas(0.85), p = PITCH[take]
    noise(out, { pass: 'band', from: 1500, to: 620, glide: 0.16, q: 1.2, attack: 0.09, decay: 0.12, level: 0.25, seed: r() })
    thump(out, 0.16, 0.95 * p, 1, r, { click: 1, body: 1, tail: 0.7 })
    knock(out, 0.162, 330 * p, 0.35, r)
    thump(out, 0.3, 1.16 * p, 0.28, r); thump(out, 0.385, 1.26 * p, 0.12, r)
    warm(out, 1.9)
    room(out, 0.14, 0.45)
    return out
  } },
  flip: { takes: 3, peak: -7, rank: 2, copies: 4, drift: 0.5, make(take, _, r) {
    const out = canvas(0.45), p = PITCH[take]
    noise(out, { pass: 'band', from: 700 * p, to: 1800 * p, glide: 0.06, q: 1.1, attack: 0.02, decay: 0.07, level: 0.55, seed: r() })
    noise(out, { at: 0.07, pass: 'band', from: 1700 * p, to: 800 * p, glide: 0.06, q: 1.1, attack: 0.02, decay: 0.06, level: 0.5, seed: r() })
    thump(out, 0.13, 1.22 * p, 0.7, r, { click: 1, body: 0.8, tail: 0.6 })
    room(out, 0.1, 0.35)
    return out
  } },
  dice: { takes: 3, peak: -6, rank: 2, copies: 1, drift: 0.3, make(take, _, r) {
    const out = canvas(1.1)
    let at = 0.01, gap = 0.13
    for (let i = 0; i < 9 + take; i++) {
      const level = 0.85 * 0.84 ** i
      knock(out, at, (470 + 190 * r()) * PITCH[take], level, r)
      noise(out, { at, pass: 'band', from: 950, q: 1, decay: 0.05, level: level * 0.5, seed: r() })
      at += gap * (0.8 + 0.4 * r()); gap *= 0.87
    }
    room(out, 0.14, 0.4)
    return out
  } },
  crown: { takes: 1, peak: -6, rank: 3, copies: 1, drift: 0, tuned: true, make(_, tonic, r) { // a brass ring is pressed into clay
    const out = canvas(1.9), f = hertz(tonic + 12)
    thump(out, 0, 1.1, 0.5, r, { click: 1, body: 0.8, tail: 1 })
    for (const [ratio, level, ring] of [[1, 0.42, 1.5], [1.006, 0.24, 1.3], [1.5, 0.2, 1.1], [2.76, 0.2, 0.75], [5.4, 0.1, 0.35], [8.9, 0.04, 0.16]]) if (f * ratio < 11000) tone(out, { at: 0.035, from: f * ratio, decay: ring, attack: 0.0015, level })
    phrase(out, tonic, [['bell', 16, 0.16, 0.26], ['bell', 19, 0.28, 0.3]])
    room(out, 0.2, 1)
    return out
  } },
  refuse: { takes: 2, peak: -8, rank: 2, copies: 1, drift: 0.2, make(take, _, r) { // wood says no, without anger
    const out = canvas(0.4)
    knock(out, 0, 400 * PITCH[take], 0.9, r); knock(out, 0.105, 335 * PITCH[take], 0.75, r)
    room(out, 0.12, 0.3)
    return out
  } },

  /* ---------- The ground around ---------- */
  whistleStart: { takes: 1, peak: -10, rank: 3, copies: 1, drift: 0, make: () => whistle([[0, 0.11], [0.19, 0.42]], 1.3) },
  whistleEnd: { takes: 1, peak: -10, rank: 3, copies: 1, drift: 0, make: () => whistle([[0, 0.15], [0.26, 0.15], [0.52, 0.72]], 2) },
  crowdOoh: { takes: 2, peak: -10, rank: 1, copies: 1, drift: 0.3, make: (_, __, r) => crowd(1.9, 18, r, { spread: 0.16, attack: 0.16, fall: 1.1, pitch: [0.92, 1.16, 0.82], vowel: [[360, 3, 1], [820, 3, 0.95], [2300, 3, 0.08]], breath: 0.22 }) },
  crowdCheer: { takes: 2, peak: -8, rank: 1, copies: 1, drift: 0.3, make(_, __, r) {
    const out = crowd(3, 26, r, { spread: 0.5, attack: 0.1, fall: 0.8, pitch: [0.95, 1.25, 1.02], vowel: [[620, 2, 1], [1150, 2.5, 0.8], [2400, 2.5, 0.3]], breath: 0.5 })
    const hands = canvas(3)
    for (let i = 0; i < 70; i++) { const at = 0.25 + 2.3 * r(); noise(hands, { at, pass: 'band', from: 900 + 900 * r(), q: 1.3, decay: 0.03, level: 0.3 * (1 - at / 2.8) * (0.4 + 0.6 * r()), seed: r() }) }
    room(hands, 0.4, 1, 2200)
    add(out, hands)
    return out
  } },

  /* ---------- Notes in the key of the music ---------- */
  win: { takes: 1, peak: -4, rank: 3, copies: 1, drift: 0, tuned: true, make(_, tonic) {
    const out = canvas(3)
    phrase(out, tonic, [
      ['marimba', 7, 0, 0.7], ['marimba', 9, 0.13, 0.75], ['marimba', 12, 0.26, 0.85], ['marimba', 16, 0.45, 1],
      ['nylon', 7, 0, 0.5], ['nylon', 9, 0.13, 0.5], ['nylon', 12, 0.26, 0.55],
      ['nylon', 0, 0.45, 0.6], ['nylon', 4, 0.465, 0.5], ['nylon', 7, 0.48, 0.5], ['nylon', 12, 0.495, 0.55],
      ['bell', 24, 0.72, 0.4], ['bell', 28, 0.84, 0.35], ['bell', 31, 0.96, 0.35],
      ['marimba', 12, 1.1, 0.8], ['nylon', 0, 1.1, 0.6], ['nylon', 7, 1.115, 0.5], ['nylon', 16, 1.13, 0.55], ['tap', 50, 0.45, 0.5], ['tap', 50, 1.1, 0.5],
    ])
    warm(out, 1.5)
    return out
  } },
  loss: { takes: 1, peak: -8, rank: 3, copies: 1, drift: 0, tuned: true, make(_, tonic) { // falls gently and comes home: not a punishment
    const out = canvas(2.9)
    phrase(out, tonic, [['marimba', 7, 0, 0.6], ['marimba', 5, 0.24, 0.55], ['marimba', 2, 0.5, 0.5], ['marimba', 0, 0.84, 0.6], ['nylon', -5, 0.84, 0.4], ['nylon', 4, 0.87, 0.4], ['nylon', 0, 0, 0.35]])
    return out
  } },
  draw: { takes: 1, peak: -8, rank: 3, copies: 1, drift: 0, tuned: true, make(_, tonic) { // stays in the middle
    const out = canvas(2.7)
    phrase(out, tonic, [['marimba', 7, 0, 0.6], ['marimba', 9, 0.18, 0.6], ['marimba', 7, 0.36, 0.6], ['nylon', 0, 0.62, 0.5], ['nylon', 5, 0.64, 0.45], ['nylon', 7, 0.66, 0.5], ['bell', 19, 0.8, 0.25]])
    return out
  } },
  turn: { takes: 1, peak: -12, rank: 2, copies: 1, drift: 0, tuned: true, make(_, tonic) { const out = canvas(0.9); phrase(out, tonic, [['marimba', 7, 0, 0.6], ['marimba', 12, 0.09, 0.5]]); return out } },
  hint: { takes: 1, peak: -14, rank: 2, copies: 1, drift: 0, tuned: true, make(_, tonic) { const out = canvas(1.6); phrase(out, tonic, [['bell', 12, 0, 0.5], ['bell', 16, 0.09, 0.5], ['bell', 19, 0.18, 0.55], ['marimba', 12, 0, 0.3]]); return out } },
  help: { takes: 1, peak: -10, rank: 2, copies: 1, drift: 0, tuned: true, make(_, tonic) { const out = canvas(1.1); phrase(out, tonic, [['marimba', 4, 0, 0.5], ['marimba', 9, 0.13, 0.6]]); return out } },
  lessonDone: { takes: 1, peak: -7, rank: 3, copies: 1, drift: 0, tuned: true, make(_, tonic) { const out = canvas(1.9); phrase(out, tonic, [['marimba', 7, 0, 0.6], ['marimba', 9, 0.11, 0.6], ['marimba', 12, 0.22, 0.8], ['nylon', 0, 0.22, 0.5], ['nylon', 4, 0.235, 0.45], ['bell', 19, 0.36, 0.35]]); return out } },
  warn: { takes: 1, peak: -8, rank: 3, copies: 1, drift: 0, tuned: true, make(_, tonic, r) { // "wait, look again"
    const out = canvas(1)
    phrase(out, tonic, [['marimba', 9, 0, 0.6], ['marimba', 8, 0.15, 0.6]])
    knock(out, 0, 520, 0.4, r); knock(out, 0.15, 490, 0.4, r)
    return out
  } },

  /* ---------- Buttons ---------- */
  press: { takes: 3, peak: -6, rank: 2, copies: 2, drift: 0.3, make: (take, _, r) => button(PITCH[take], r) },
  back: { takes: 2, peak: -6, rank: 2, copies: 2, drift: 0.3, make: (take, _, r) => button(0.75 * PITCH[take], r) },
  pick: { takes: 1, peak: -9, rank: 2, copies: 2, drift: 0, tuned: true, make(_, tonic, r) { const out = canvas(0.8); add(out, button(1.1, r), 0.8); phrase(out, tonic, [['marimba', 12, 0.01, 0.5]]); return out } },
}

/** The tonic between F sharp 4 and F 5: notes there survive on a small speaker. */
export const tonicOf = (key: number) => 66 + ((((key - 66) % 12) + 12) % 12)
const seedOf = (name: string, take: number) => { let h = 2166136261; for (const c of name + take) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }

export function effect(name: CueName, take: number, key: number): Float32Array {
  const recipe = EFFECTS[name]
  return finish(recipe.make(take, tonicOf(key), random(seedOf(name, take))), 10 ** (recipe.peak / 20))
}
/** The name under which a take is kept. Tuned takes belong to one key. */
export const takeId = (name: CueName, take: number, key: number) => (EFFECTS[name].tuned ? `${name}:${take}@${((key % 12) + 12) % 12}` : `${name}:${take}`)
