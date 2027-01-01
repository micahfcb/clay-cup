/** The instruments of the music, made by arithmetic. Each call renders one note. Pure. */
import { RATE, add, canvas, filter, finish, hertz, noise, random, room, tone } from './synth.ts'

export type Instrument = 'nylon' | 'marimba' | 'bell' | 'bass' | 'shaker' | 'tap'

/** A plucked string: a burst of noise runs around a loop of one period and loses its treble on the way. */
function pluck(f: number, seconds: number, bright: number, ring: number, seed: number): Float32Array {
  const out = canvas(seconds), r = random(seed), period = RATE / f
  // The averaging in the loop delays by `1 - bright` samples. The rest of the fraction is read between two samples.
  const exact = period - (1 - bright), size = Math.floor(exact), part = exact - size
  const line = new Float32Array(size + 1), start = Math.max(2, Math.round(size * 0.18))
  let soft = 0
  const burst = new Float32Array(size + 1)
  for (let i = 0; i <= size; i++) { soft += 0.35 * (r() * 2 - 1 - soft); burst[i] = soft }
  for (let i = 0; i <= size; i++) line[i] = burst[i] - (i >= start ? burst[i - start] : 0) // plucked near the hole
  let mean = 0
  for (const v of line) mean += v / line.length
  for (let i = 0; i < line.length; i++) line[i] -= mean
  const loss = 10 ** (-3 / (f * ring))
  let before = 0
  for (let i = 0, p = 0; i < out.length; i++, p = p === size ? 0 : p + 1) {
    const next = p === size ? 0 : p + 1
    const v = line[next] * (1 - part) + line[p] * part
    out[i] = v
    line[p] = loss * (bright * v + (1 - bright) * before)
    before = v
  }
  return out
}

export function note(instrument: Instrument, midi: number): Float32Array {
  const f = hertz(midi)
  if (instrument === 'nylon') {
    const string = pluck(f, 2.2, Math.min(0.93, Math.max(0.6, 0.6 + (midi - 54) * 0.013)), 2.6 * (220 / f) ** 0.35, midi), out = canvas(2.2)
    add(out, string, 0.8)
    add(out, filter(string, 'band', 210, 1.5), 0.5) // the air in the body
    add(out, filter(string, 'band', 430, 2), 0.45)
    noise(out, { pass: 'band', from: 1400, decay: 0.014, level: 0.05, seed: 0.3 }) // the finger
    room(out, 0.16, 0.9, 2200)
    return finish(filter(out, 'low', 4200), 0.8)
  }
  if (instrument === 'marimba') {
    const out = canvas(1.5), ring = Math.min(1.2, 0.95 * (330 / f) ** 0.5)
    tone(out, { from: f, decay: ring, attack: 0.003, level: 0.8 })
    tone(out, { from: f * 3.95, decay: ring * 0.3, level: 0.16 })
    if (f * 9.4 < 9000) tone(out, { from: f * 9.4, decay: 0.05, level: 0.06 })
    noise(out, { pass: 'band', from: 900, q: 0.8, decay: 0.022, level: 0.2, seed: 0.6 })
    room(out, 0.18, 0.8)
    return finish(out, 0.8)
  }
  if (instrument === 'bell') {
    const out = canvas(1.8)
    for (const [ratio, level, ring] of [[1, 0.7, 1.5], [2.01, 0.16, 0.9], [2.76, 0.2, 0.7], [5.4, 0.08, 0.3]]) if (f * ratio < 9000) tone(out, { from: f * ratio, decay: ring, attack: 0.002, level })
    room(out, 0.2, 1)
    return finish(out, 0.8)
  }
  if (instrument === 'bass') {
    const string = pluck(f, 1.5, 0.5, 1.5, midi), out = canvas(1.5)
    tone(out, { from: f, decay: 1.2, attack: 0.006, level: 0.3, drive: 3 })
    tone(out, { from: f * 2, decay: 0.9, attack: 0.006, level: 0.4, drive: 2 }) // the octave is what a tablet can play
    tone(out, { from: f * 3, decay: 0.6, attack: 0.006, level: 0.3 })
    tone(out, { from: f * 4, decay: 0.45, attack: 0.006, level: 0.3 })
    tone(out, { from: f * 6, decay: 0.3, attack: 0.006, level: 0.14 })
    add(out, string, 0.35)
    return finish(filter(out, 'low', 1500), 0.8)
  }
  if (instrument === 'shaker') {
    const out = canvas(0.14)
    noise(out, { pass: 'band', from: 5200, to: 6200, q: 1.1, attack: 0.022, decay: 0.085, level: 1, seed: (midi % 7) / 7 })
    return finish(out, 0.8)
  }
  const out = canvas(0.4) // tap: fingers on a wooden box
  tone(out, { from: f * 1.9, to: f, glide: 0.04, decay: 0.16, level: 0.8, drive: 2 })
  noise(out, { pass: 'band', from: 1100, to: 700, q: 0.9, decay: 0.035, level: 0.6, seed: (midi % 5) / 5 })
  room(out, 0.14, 0.4)
  return finish(out, 0.8)
}
