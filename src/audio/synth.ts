/**
 * Building blocks for every sound. Pure: numbers in, samples out, no browser needed.
 * Sounds are rendered once, before they are needed, and then only played back.
 */
export const RATE = 32000

/** A small repeatable random source. The same seed gives the same sound on each device. */
export function random(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const canvas = (seconds: number) => new Float32Array(Math.ceil(seconds * RATE))
export const hertz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/** Two seconds of noise, made once and read from different places. */
let noiseTable: Float32Array | null = null
function noiseSource(): Float32Array {
  if (!noiseTable) {
    const r = random(7)
    noiseTable = new Float32Array(RATE * 2)
    for (let i = 0; i < noiseTable.length; i++) noiseTable[i] = r() * 2 - 1
  }
  return noiseTable
}

type Shape = { at?: number; attack?: number; /** Time at full level, between attack and decay. */ hold?: number; /** Time to fall by 60 dB. */ decay: number; level: number }
const envelope = (t: number, attack: number, hold: number, decay: number) =>
  t < attack ? t / attack : t < attack + hold ? 1 : Math.exp((-6.908 * (t - attack - hold)) / decay)

/** A wave whose pitch glides by equal ratios. `drive` adds overtones, so that a small speaker can show a low note. */
export function tone(out: Float32Array, o: Shape & { from: number; to?: number; glide?: number; wave?: 'sine' | 'triangle'; drive?: number }) {
  const { from, to = from, attack = 0.002, hold = 0, decay, level, drive = 0 } = o
  const glide = o.glide ?? decay, start = Math.round((o.at ?? 0) * RATE)
  const count = Math.min(out.length - start, Math.ceil((attack + hold + decay) * RATE))
  const ratio = Math.log(to / from), norm = drive ? Math.tanh(drive) : 1
  let phase = 0
  for (let i = 0; i < count; i++) {
    const t = i / RATE
    phase += (from * Math.exp(ratio * Math.min(1, t / glide))) / RATE
    const p = phase - Math.floor(phase)
    let v = o.wave === 'triangle' ? 1 - 4 * Math.abs(((p + 0.25) % 1) - 0.5) : Math.sin(2 * Math.PI * p)
    v *= envelope(t, attack, hold, decay)
    out[start + i] += level * (drive ? Math.tanh(drive * v) / norm : v)
  }
}

export type Pass = 'low' | 'band' | 'high'
/** Runs samples through one filter whose frequency may glide. Reads `read(i)` and hands the result to `write(i, v)`. */
function sweep(count: number, kind: Pass, q: number, from: number, to: number, glide: number, read: (i: number) => number, write: (i: number, v: number) => void) {
  const k = 1 / q, ratio = Math.log(to / from)
  let s1 = 0, s2 = 0, a1 = 0, a2 = 0, a3 = 0
  for (let i = 0; i < count; i++) {
    if (i % 16 === 0) {
      const f = Math.min(RATE * 0.45, from * Math.exp(ratio * Math.min(1, i / RATE / glide))), g = Math.tan((Math.PI * f) / RATE)
      a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2
    }
    const x = read(i), v3 = x - s2, band = a1 * s1 + a2 * v3, low = s2 + a2 * s1 + a3 * v3
    s1 = 2 * band - s1; s2 = 2 * low - s2
    write(i, kind === 'low' ? low : kind === 'band' ? k * band : x - k * band - low)
  }
}

/** Filtered noise with an envelope: air, skin on clay, friction. */
export function noise(out: Float32Array, o: Shape & { pass: Pass; from: number; to?: number; glide?: number; q?: number; /** Where to start reading, 0 to 1. */ seed: number }) {
  const { from, to = from, attack = 0.001, hold = 0, decay, level, q = 0.8 } = o
  const start = Math.round((o.at ?? 0) * RATE), count = Math.min(out.length - start, Math.ceil((attack + hold + decay) * RATE))
  const table = noiseSource(), offset = Math.floor((o.seed % 1) * table.length)
  sweep(count, o.pass, q, from, to, o.glide ?? attack + hold + decay,
    (i) => table[(offset + i) % table.length],
    (i, v) => { out[start + i] += level * v * envelope(i / RATE, attack, hold, decay) })
}

/** Filters a whole buffer and returns a new one. */
export function filter(input: Float32Array, pass: Pass, from: number, q = 0.7, to = from, glide = input.length / RATE): Float32Array {
  const out = new Float32Array(input.length)
  sweep(input.length, pass, q, from, to, glide, (i) => input[i], (i, v) => { out[i] = v })
  return out
}
export function add(out: Float32Array, input: Float32Array, level = 1, at = 0) {
  const start = Math.round(at * RATE), n = Math.min(input.length, out.length - start)
  for (let i = 0; i < n; i++) out[start + i] += level * input[i]
}

/** Small wet bubbles: short sines that rise. This is what makes a noise sound like soft clay. */
export function squelch(out: Float32Array, o: { at: number; span: number; count: number; low: number; high: number; level: number; r: () => number }) {
  for (let i = 0; i < o.count; i++) {
    const f = o.low * (o.high / o.low) ** o.r(), long = 0.014 + 0.03 * (o.low / f)
    tone(out, { at: o.at + o.span * ((i + o.r() * 0.9) / o.count), from: f, to: f * (1.35 + 0.5 * o.r()), attack: 0.003, decay: long, level: o.level * (0.5 + 0.5 * o.r()) })
  }
}

/** A small, dull room, rendered into the sound. Live reverb costs too much on a slow tablet. */
export function room(out: Float32Array, wet: number, seconds: number, dull = 2600) {
  const damp = 1 - Math.exp((-2 * Math.PI * dull) / RATE), sum = new Float32Array(out.length)
  for (const ms of [23.1, 29.3, 34.7, 41.9]) {
    const size = Math.round((ms / 1000) * RATE), line = new Float32Array(size), back = 10 ** ((-3 * ms) / 1000 / seconds)
    let soft = 0
    for (let i = 0, p = 0; i < out.length; i++, p = p + 1 === size ? 0 : p + 1) {
      const v = line[p]
      soft += damp * (v - soft)
      line[p] = out[i] + soft * back
      sum[i] += v
    }
  }
  const size = Math.round(0.0051 * RATE), line = new Float32Array(size)
  for (let i = 0, p = 0; i < out.length; i++, p = p + 1 === size ? 0 : p + 1) {
    const v = line[p] - 0.6 * sum[i]
    line[p] = sum[i] + 0.6 * v
    out[i] += wet * 0.5 * v
  }
}

/** Presses a sound together and adds overtones: denser and warmer at the same highest sample. */
export function warm(out: Float32Array, drive: number): Float32Array {
  let top = 1e-9
  for (const v of out) top = Math.max(top, Math.abs(v))
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh((drive * out[i]) / top)
  return out
}

/** Takes away what no speaker can play, sets the highest sample to `peak`, and closes the end without a click. */
export function finish(out: Float32Array, peak: number): Float32Array {
  const clean = filter(out, 'high', 45)
  let top = 1e-9
  for (const v of clean) top = Math.max(top, Math.abs(v))
  const end = Math.min(clean.length, Math.round(0.02 * RATE))
  for (let i = 0; i < clean.length; i++) clean[i] *= (peak / top) * Math.min(1, (clean.length - 1 - i) / end)
  return clean
}
