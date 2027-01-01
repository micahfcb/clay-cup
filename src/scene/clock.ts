/** Time helpers for motion. Pieces change their pose 12 times per second, like clay that is moved by hand between two photos. */
export const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b)
export const held12 = (t: number) => Math.floor(t * 12) / 12
/** Moves toward a goal at the same speed on every screen. */
export const toward = (x: number, goal: number, k: number, dt: number) => goal + (x - goal) * Math.exp(-k * dt)
export const easeInOut = (t: number) => t * t * (3 - 2 * t)
export const easeOut = (t: number) => 1 - (1 - t) ** 3

/** Things that happen in time. `run` gets 0 to 1. `end` is always called once, also when the line is rushed. */
export type Track = { from: number; length: number; run?: (k: number) => void; begin?: () => void; end?: () => void; started?: boolean }
export class Line {
  now = 0; speed = 1; tracks: Track[] = []
  get busy() { return this.tracks.length > 0 }
  add(after: number, length: number, t: Omit<Track, 'from' | 'length'>) { this.tracks.push({ from: this.now + after, length: Math.max(length, 1e-4), ...t }) }
  step(dt: number) {
    if (!this.tracks.length) { this.speed = 1; return }
    this.now += dt * this.speed
    for (const t of [...this.tracks].sort((a, b) => a.from - b.from)) {
      if (this.now < t.from || !this.tracks.includes(t)) continue
      if (!t.started) { t.started = true; t.begin?.() }
      const k = clamp((this.now - t.from) / t.length); t.run?.(k)
      if (k >= 1) { this.tracks = this.tracks.filter((x) => x !== t); t.end?.() }
    }
  }
  clear() { this.tracks = []; this.speed = 1 }
}
