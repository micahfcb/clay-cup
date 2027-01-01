/** Plays the music of one place at a time. Notes go to the clock of the sound output about a second early, so a busy picture never makes them late. */
import { note, type Instrument } from './instruments.ts'
import { toBuffer } from './mixer.ts'
import { barNotes, barSeconds, catchUp, sampleId, sampleOf, samplesFor, type Note, type Piece } from './music.ts'
import { pieceOf, type Place } from './places.ts'

const AHEAD = 1.2, WAKE = 120
/** Most notes at a time. A slow tablet must not notice the music. */
const MOST = 14
/** All music against the effects. Set with the numbers of the dev page. */
const LEVEL = 0.15

type Tune = {
  piece: Piece; out: GainNode; late: GainNode; index: number; time: number
  sources: { node: AudioBufferSourceNode; start: number; end: number }[]
  /** Bars that are already on their way, for a layer that joins in the middle. */ sent: { index: number; time: number }[]
}

export class Player {
  onTick: () => void = () => {}
  private ctx: BaseAudioContext | null = null
  private to: AudioNode | null = null
  private piece: Piece | null = null
  private matchPoint = false
  private tune: Tune | null = null
  private running = false
  private timer: ReturnType<typeof setInterval> | undefined
  private readonly samples = new Map<string, AudioBuffer>()
  private missing: string[] = []
  private lastKey = pieceOf('menu').key

  /** Tonic of the piece that plays, or of the last one. Tuned effects follow it. */
  get key() { return this.lastKey }

  /** A new output after the old one died: the piece starts again there. */
  connect(ctx: BaseAudioContext, to: AudioNode) { this.ctx = ctx; this.to = to; this.tune = null }

  go(place: Place | null, mood: 'calm' | 'matchPoint') {
    const matchPoint = mood === 'matchPoint', piece = place ? pieceOf(place) : null, same = piece === this.piece
    if (matchPoint !== this.matchPoint) { this.matchPoint = matchPoint; if (same) this.layer() }
    if (same) return
    this.piece = piece
    this.leave()
    if (!piece) return
    this.lastKey = piece.key
    const needed = samplesFor(piece), keep = new Set([...needed, ...samplesFor(pieceOf('menu'))])
    for (const id of this.samples.keys()) if (!keep.has(id)) this.samples.delete(id)
    this.missing = needed.filter((id) => !this.samples.has(id))
  }
  /** Makes one more sample. False when all are there. */
  prepare(): boolean {
    const id = this.missing.shift()
    if (!id) return false
    if (!this.samples.has(id)) { const [instrument, midi] = id.split(':'); this.samples.set(id, toBuffer(note(instrument as Instrument, Number(midi)))) }
    if (!this.missing.length) this.pump()
    return true
  }
  run(on: boolean) {
    if (on === this.running) return
    this.running = on
    clearInterval(this.timer)
    if (on && typeof window !== 'undefined') this.timer = setInterval(() => { this.pump(); this.onTick() }, WAKE)
    if (on) this.pump()
  }
  /** Schedules everything up to `until` at once, to render a piece faster than real time. */
  fill(until: number) { clearInterval(this.timer); while (this.prepare()); this.pump(until) }

  private pump(until = (this.ctx?.currentTime ?? 0) + AHEAD) {
    const { ctx, piece } = this
    if (!this.running || !ctx || !this.to || !piece || this.missing.length) return
    const now = ctx.currentTime
    if (!this.tune) {
      const out = ctx.createGain(), late = ctx.createGain()
      out.gain.value = 0; out.gain.setTargetAtTime(LEVEL, now, 0.35); late.gain.value = this.matchPoint ? 1 : 0
      late.connect(out).connect(this.to)
      this.tune = { piece, out, late, index: 0, time: now + 0.15, sources: [], sent: [] }
    }
    const tune = this.tune, long = barSeconds(piece)
    Object.assign(tune, catchUp(tune.index, tune.time, now, long))
    tune.sources = tune.sources.filter((s) => s.end > now)
    tune.sent = tune.sent.filter((b) => b.time + long > now)
    while (tune.time < until) {
      for (const n of barNotes(piece, tune.index)) if (!n.late || this.matchPoint) this.send(tune, n, tune.time)
      const bar = { index: tune.index, time: tune.time }
      if (this.matchPoint) this.joined.add(bar)
      tune.sent.push(bar)
      tune.index++; tune.time += long
    }
  }
  private send(tune: Tune, n: Note, bar: number) {
    const ctx = this.ctx!, start = bar + n.at, buffer = this.samples.get(sampleId(n))
    if (!buffer || start < ctx.currentTime) return
    if (tune.sources.reduce((c, s) => c + (s.start <= start && s.end > start ? 1 : 0), 0) >= MOST) return
    const node = ctx.createBufferSource(), level = ctx.createGain(), rate = 2 ** ((n.midi - sampleOf(n.midi)) / 12)
    node.buffer = buffer; node.playbackRate.value = rate; level.gain.value = n.level
    node.connect(level).connect(n.late ? tune.late : tune.out)
    node.start(start)
    tune.sources.push({ node, start, end: start + buffer.duration / rate })
  }
  /** Match point begins or ends: the piece goes on, and one layer comes in or fades away. */
  private layer() {
    const { tune, ctx } = this
    if (!tune || !ctx) return
    const now = ctx.currentTime
    tune.late.gain.setTargetAtTime(this.matchPoint ? 1 : 0, now, this.matchPoint ? 0.25 : 0.7)
    // Bars that are already sent get their late notes now, unless they have them from a moment ago.
    if (this.matchPoint) for (const bar of tune.sent) if (!this.joined.has(bar)) { this.joined.add(bar); for (const n of barNotes(tune.piece, bar.index)) if (n.late) this.send(tune, n, bar.time) }
  }
  private readonly joined = new WeakSet<object>()

  private leave() {
    const { tune, ctx } = this
    this.tune = null
    if (!tune || !ctx) return
    const now = ctx.currentTime
    tune.out.gain.cancelScheduledValues(now)
    tune.out.gain.setTargetAtTime(0, now, 0.45)
    for (const s of tune.sources) try { s.node.stop(Math.max(now + 2.5, s.start)) } catch { /* already over */ }
  }
}
