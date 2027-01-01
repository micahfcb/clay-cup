/** Two groups, a limiter and a ceiling. Takes any audio context, so the dev page measures the same chain that plays. */
import { RATE } from './synth.ts'

export function toBuffer(samples: Float32Array): AudioBuffer {
  const buffer = new AudioBuffer({ length: samples.length, sampleRate: RATE, numberOfChannels: 1 })
  buffer.getChannelData(0).set(samples)
  return buffer
}

export class Mixer {
  readonly ctx: BaseAudioContext
  readonly effects: GainNode
  readonly music: GainNode
  private readonly room: GainNode
  /** Past the limiter: a fresh limiter swallows its first 0.3 s, and the very first tap must be heard. */
  private readonly early: GainNode

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx
    const gain = (to: AudioNode, value = 1) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g }
    // Straight up to 0.6, then it bends towards 0.88. No sample passes that.
    const ceiling = ctx.createWaveShaper(), curve = new Float32Array(4097)
    for (let i = 0; i < curve.length; i++) { const x = (i / 2048 - 1) * 4, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.28 * Math.tanh((a - 0.6) / 0.28)) }
    ceiling.curve = curve; ceiling.connect(ctx.destination)
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -3; limiter.knee.value = 3; limiter.ratio.value = 12; limiter.attack.value = 0.002; limiter.release.value = 0.14
    limiter.connect(gain(ceiling, 0.25 * LIMITER_BOOST)) // the curve covers -4 to 4
    this.early = gain(ceiling, 0.25)
    this.effects = gain(limiter)
    this.music = gain(limiter)
    this.room = gain(this.music)
  }
  /** Where the music player connects. */
  get tunes(): AudioNode { return this.room }

  switch(group: 'music' | 'effects', on: boolean) { this[group].gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.03) }
  /** Down in about 40 ms, back in about 400 ms. */
  duck(level: number, down: boolean) { this.room.gain.setTargetAtTime(level, this.ctx.currentTime, down ? 0.016 : 0.16) }

  /** Plays finished samples. Returns the way to stop them early without a click. */
  play(buffer: AudioBuffer, o: { at?: number; rate: number; gain: number; pan?: number }): { stop: () => void; end: number } {
    const { ctx } = this, at = Math.max(ctx.currentTime, o.at ?? 0), source = ctx.createBufferSource(), level = ctx.createGain(), to = at < 0.35 ? this.early : this.effects
    source.buffer = buffer; source.playbackRate.value = o.rate; level.gain.value = o.gain
    source.connect(level)
    if (o.pan && Math.abs(o.pan) > 0.04) {
      const pan = ctx.createStereoPanner()
      pan.pan.value = Math.max(-1, Math.min(1, o.pan)) * 0.45 // a hand may cover one speaker
      level.connect(pan).connect(to)
    } else level.connect(to)
    source.start(at)
    return { end: at + buffer.duration / o.rate, stop: () => { const t = ctx.currentTime; level.gain.setTargetAtTime(0, t, 0.012); source.stop(t + 0.07) } }
  }
}
/** Takes back the hidden gain of the browser's compressor. Measured with a quiet tone on the dev page. */
export const LIMITER_BOOST = 1 / 1.1355
