/** Three steps of quality. The step goes down when frames are slow, resolution first, and never up during a visit. */
export type Step = 'low' | 'middle' | 'high'
/** `sharp`: most pixels per point of the screen. `most`: most pixels in all. `fine`: detail of the piece models. */
const STEPS: Record<Step, { sharp: number; most: number; fine: number }> = { high: { sharp: 2, most: 5.2e6, fine: 1 }, middle: { sharp: 1.5, most: 2.2e6, fine: 0.8 }, low: { sharp: 1, most: 1.1e6, fine: 0.6 } }
const ORDER: Step[] = ['low', 'middle', 'high']

export class Quality {
  step: Step; /** A last help on the lowest step. */ scale = 1; private times: number[] = []; private wanted: 'auto' | Step = 'auto'
  constructor() {
    const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8, finger = matchMedia('(pointer: coarse)').matches
    this.step = finger ? (memory <= 3 || navigator.hardwareConcurrency <= 4 ? 'low' : 'middle') : 'high'
  }
  want(w: 'auto' | Step) { this.wanted = w; if (w !== 'auto') { this.step = w; this.scale = 1 } this.times = [] }
  get fine() { return STEPS[this.step].fine }
  /** Pixels per point for a canvas of this size. */
  ratio(w: number, h: number) { const s = STEPS[this.step]; return Math.max(0.5, Math.min(devicePixelRatio || 1, s.sharp, Math.sqrt(s.most / Math.max(w * h, 1))) * this.scale) }
  /** Gets the length of each frame during motion. True when something was lowered. */
  frame(ms: number): boolean {
    if (this.wanted !== 'auto' || ms > 250) return false
    this.times.push(ms); if (this.times.length < 45) return false
    const sorted = [...this.times].sort((a, b) => a - b), usual = sorted[Math.floor(sorted.length * 0.6)]; this.times = []
    if (usual < 21) return false
    if (this.step !== 'low') { this.step = ORDER[ORDER.indexOf(this.step) - 1]; return true }
    if (this.scale > 0.65) { this.scale -= 0.15; return true }
    return false
  }
}
