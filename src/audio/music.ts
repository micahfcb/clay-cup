/**
 * Turns the data of a place into notes. Pure: the same bar always gives the same notes, and no bar knows about the sound output.
 * A piece has sections (chords and a tune), parts (who plays what) and a form (which section, with which parts, in which order).
 */
import type { Instrument } from './instruments.ts'
import { random } from './synth.ts'

export type Part = {
  instrument: Instrument
  /** `chords` and `bass` read digits, `beat` reads x, X and o, `tune` plays the tune of the section. */
  play: 'chords' | 'bass' | 'beat' | 'tune'
  /** One bar per entry, any number of steps. Each bar takes one of them. chords: 0 is the root below, 1 and up climb the chord. bass: 0 root, 5 fifth. */
  patterns?: string[]
  level: number; /** Semitones up or down. */ shift?: number
  /** Joins only at match point. */ late?: boolean
}
export type Section = { /** One chord per bar: step of the scale, then the kind: M7 m7 7 s 6 9 m or nothing. */ chords: string; /** Bars split by |, steps by spaces. Steps of the major scale: 8 is the octave. */ tune?: string }
export type Piece = {
  /** Tonic as a MIDI number. */ key: number
  /** Quarter notes per minute, and per bar. */ bpm: number; beats: number
  /** 0 to 1: how late the second of two short steps is. */ swing?: number
  /** Lowest note of the chords. */ low: number
  sections: Record<string, Section>; parts: Record<string, Part>
  /** Section, then the parts that play in it. Late parts are added at match point. */ form: [section: string, parts: string][]
}
export type Note = { /** Seconds after the bar line. */ at: number; instrument: Instrument; midi: number; level: number; late: boolean }

const SCALE = [0, 2, 4, 5, 7, 9, 11]
const KINDS: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], '7': [0, 4, 7, 10], s: [0, 5, 7, 10], '6': [0, 4, 7, 9], '9': [0, 2, 4, 7] }
export const degree = (step: number) => SCALE[(step - 1) % 7] + 12 * Math.floor((step - 1) / 7)

export function chord(name: string, key: number): { root: number; tones: number[] } {
  const kind = KINDS[name.slice(1)], step = Number(name[0])
  if (!kind || !(step >= 1 && step <= 7)) throw new Error(`Unknown chord ${name}`)
  const root = (key + degree(step)) % 12
  return { root, tones: kind.map((i) => (root + i) % 12) }
}
/** The note of this pitch class in the octave that starts at `low`. */
const above = (pitch: number, low: number) => low + ((((pitch - low) % 12) + 12) % 12)

export const barSeconds = (p: Piece) => (p.beats * 60) / p.bpm
const split = (text: string) => text.trim().split(/\s+/)
export const barsOf = (s: Section) => split(s.chords).length
export const barCount = (p: Piece) => p.form.reduce((n, [s]) => n + barsOf(p.sections[s]), 0)

export function barNotes(piece: Piece, index: number): Note[] {
  const r = random(Math.imul(index + 1, 2654435761)), long = barSeconds(piece)
  let bar = index % barCount(piece), place = 0
  while (bar >= barsOf(piece.sections[piece.form[place][0]])) bar -= barsOf(piece.sections[piece.form[place++][0]])
  const section = piece.sections[piece.form[place][0]], now = split(piece.form[place][1])
  const { root, tones } = chord(split(section.chords)[bar], piece.key)
  const climb = tones.map((t) => above(t, piece.low)).sort((a, b) => a - b), ground = above(root, 40)
  const notes: Note[] = []
  for (const [name, part] of Object.entries(piece.parts)) {
    if (!part.late && !now.includes(name)) continue
    const tune = part.play === 'tune' ? section.tune?.split('|')[bar] : undefined
    const steps = part.play === 'tune' ? (tune ? split(tune) : []) : [...part.patterns![Math.floor(r() * part.patterns!.length)]]
    steps.forEach((step, i) => {
      if (step === '.') return
      let midi = 50 + (i % 4), level = part.level
      if (part.play === 'chords') { const n = Number(step); midi = n ? climb[(n - 1) % climb.length] + 12 * Math.floor((n - 1) / climb.length) : ground }
      else if (part.play === 'bass') midi = step === '5' ? ground + 7 : ground
      else if (part.play === 'tune') midi = piece.key + degree(Number(step))
      else level *= step === 'X' ? 1.25 : step === 'o' ? 0.5 : 0.85
      if (part.play === 'chords' && i > 0 && r() < 0.09) return // a finger rests now and then
      // Long steps are straight. Only the finest steps swing.
      const late = steps.length >= piece.beats * 4 && i % 2 ? (piece.swing ?? 0) * 0.33 : 0
      const hand = i === 0 ? 0 : r() * 0.012
      notes.push({ at: ((i + late) / steps.length) * long + hand, instrument: part.instrument, midi: midi + (part.shift ?? 0), level: level * (i === 0 ? 1 : 0.8 + 0.22 * r()), late: !!part.late })
    })
  }
  return notes.sort((a, b) => a.at - b.at)
}

/** Notes are played from samples that are at most two semitones away. */
export const sampleOf = (midi: number) => Math.round(midi / 4) * 4
export const sampleId = (n: { instrument: Instrument; midi: number }) => `${n.instrument}:${sampleOf(n.midi)}`
/** Every sample that one time through the piece needs, in the order of its first use. */
export function samplesFor(piece: Piece): string[] {
  const ids = new Set<string>()
  for (let i = 0; i < barCount(piece); i++) for (const n of barNotes(piece, i)) ids.add(sampleId(n))
  // Another round can choose other patterns, so all steps of every chord count, not only those of round one.
  for (const s of Object.values(piece.sections)) for (const name of split(s.chords)) {
    const { root, tones } = chord(name, piece.key), ground = above(root, 40), climb = tones.map((t) => above(t, piece.low)).sort((a, b) => a - b)
    for (const p of Object.values(piece.parts)) for (const c of (p.patterns ?? []).join('')) {
      if (p.play === 'chords' && c !== '.') { const n = Number(c); ids.add(sampleId({ instrument: p.instrument, midi: (n ? climb[(n - 1) % climb.length] + 12 * Math.floor((n - 1) / climb.length) : ground) + (p.shift ?? 0) })) }
      if (p.play === 'bass' && c !== '.') ids.add(sampleId({ instrument: p.instrument, midi: ground + (c === '5' ? 7 : 0) + (p.shift ?? 0) }))
    }
  }
  return [...ids]
}

/** The first bar that is not over yet, when the clock has moved on without us. */
export function catchUp(index: number, time: number, now: number, long: number): { index: number; time: number } {
  const missed = Math.max(0, Math.floor((now - time) / long))
  return { index: index + missed, time: time + missed * long }
}
