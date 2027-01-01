/** Made things for the menus: the coach, whistles, the two kinds of players, the ball, a handshake. */
import { ball, brick, can, egg, Field, hoop, norm, panels, roll, type Scene, type V } from './lib/march.ts'
import { clamp, noise3, smooth } from './lib/noise.ts'

const SKIN = '#c98f68', HAIR = '#b9ab97', JACKET = '#35574f', TRIM = '#d9bf97', PANTS = '#39405a', BRASS = '#cf9a55', BEAD = '#17120f', CAP = '#b8431f', KNIT = '#c98a2c'

export type Pose = { /** Hands, from the middle of the chest. */ l: V; r: V; /** Elbows push outward. */ el?: number; er?: number; lean?: number; nod?: number; point?: 'l' | 'r'; smile?: number; brow?: number }
export const POSES: Record<string, Pose> = {
  talk: { l: [-0.5, -0.32, 0.2], r: [0.66, 0.2, 0.34], lean: 0.02, smile: 0.5, brow: 0.5 },
  point: { l: [-0.42, -0.34, 0.24], r: [0.8, 0.14, 0.24], point: 'r', lean: 0.05, smile: 0.3, brow: 0.2 },
  cheer: { l: [-0.62, 0.72, 0.1], r: [0.62, 0.78, 0.1], lean: 0, nod: -0.06, smile: 1, brow: 1 },
  think: { l: [-0.34, -0.22, 0.42], r: [0.2, 0.24, 0.5], lean: -0.03, nod: 0.05, smile: 0, brow: -0.5 },
}
/** A short, thick clay coach with a knitted hat, a short gray beard and a brass whistle on a cord. */
export function coach(p: Pose): Scene {
  const mats = [{ color: JACKET }, { color: SKIN }, { color: HAIR }, { color: KNIT }, { color: BEAD, kind: 'bead' as const }, { color: BRASS, kind: 'brass' as const }, { color: PANTS }, { color: TRIM }, { color: '#7c3526' }, { color: '#ece0c8' }]
  const lean = p.lean ?? 0, S: V = [0.36, 1.0, 0.02]
  const elbow = (s: number, h: V, e = 0.12): V => [s * S[0] * 0.55 + h[0] * 0.5 + s * e, 0.9 + h[1] * 0.5 - 0.1, h[2] * 0.45]
  const hl: V = [p.l[0], 1 + p.l[1], p.l[2]], hr: V = [p.r[0], 1 + p.r[1], p.r[2]], e1 = elbow(-1, p.l, p.el), e2 = elbow(1, p.r, p.er)
  return {
    mats, ground: 0,
    map(x0, y, z, f) {
      const x = x0 - lean * y
      // Legs and shoes
      f.put(roll(x, y, z, [-0.17, 0.14, 0], [-0.17, 0.44, 0], 0.145, 0.16), 6); f.put(roll(x, y, z, [0.17, 0.14, 0], [0.17, 0.44, 0], 0.145, 0.16), 6)
      f.put(egg(x, y, z, -0.18, 0.075, 0.07, 0.15, 0.09, 0.22), 8); f.put(egg(x, y, z, 0.18, 0.075, 0.07, 0.15, 0.09, 0.22), 8)
      // Jacket: a pear, with a waistband and a zip line
      f.put(egg(x, y, z, 0, 0.74, 0, 0.41, 0.46, 0.34), 0)
      f.put(hoop(x, y * 1, z * 1.18, 0, 0.44, 0, 0.3, 0.07, 1), 7)
      const front = egg(x, y, z, 0, 0.74, 0, 0.41, 0.46, 0.34)
      if (z > 0 && y > 0.5) f.put(Math.max(Math.abs(x) - 0.016, front - 0.012), 7)
      // Arms
      const arm = (s: number, e: V, h: V, m: number) => { f.melt(roll(x, y, z, [s * S[0] * 0.84, S[1] - 0.03, S[2]], e, 0.115, 0.1), m, 0.05); f.melt(roll(x, y, z, e, [h[0] - (h[0] - e[0]) * 0.16, h[1] - (h[1] - e[1]) * 0.16, h[2] - (h[2] - e[2]) * 0.16], 0.1, 0.092), m, 0.03) }
      arm(-1, e1, hl, 0); arm(1, e2, hr, 0)
      for (const [h, s, e] of [[hl, -1, e1], [hr, 1, e2]] as [V, number, V][]) {
        const q = norm([h[0] - e[0], h[1] - e[1], h[2] - e[2]])
        f.put(roll(x, y, z, [h[0] - q[0] * 0.1, h[1] - q[1] * 0.1, h[2] - q[2] * 0.1], [h[0] - q[0] * 0.06, h[1] - q[1] * 0.06, h[2] - q[2] * 0.06], 0.105), 7)
        f.put(ball(x, y, z, h[0], h[1], h[2], 0.105), 1)
        const side: V = norm([-q[1] * s, q[0] * s, 0.25])
        f.melt(roll(x, y, z, [h[0], h[1], h[2]], [h[0] + side[0] * 0.12 + q[0] * 0.04, h[1] + side[1] * 0.12 + q[1] * 0.04, h[2] + 0.04], 0.042, 0.036), 1, 0.02)
        const pointing = p.point === (s < 0 ? 'l' : 'r')
        if (pointing) f.melt(roll(x, y, z, h, [h[0] + q[0] * 0.25, h[1] + q[1] * 0.25, h[2] + q[2] * 0.25], 0.046, 0.038), 1, 0.02)
        else for (let i = -1; i <= 1; i++) f.melt(roll(x, y, z, h, [h[0] + q[0] * 0.14 - side[0] * 0.055 * i, h[1] + q[1] * 0.14 - side[1] * 0.055 * i, h[2] + q[2] * 0.12 - 0.01 * Math.abs(i)], 0.044, 0.036), 1, 0.018)
      }
      // Head, a little forward
      const hy = 1.43 - (p.nod ?? 0), X = x, Y = y - hy, Z = z - 0.05 - (p.nod ?? 0)
      f.put(roll(x, y, z, [0, 1.08, 0], [0, 1.24, 0.02], 0.15, 0.13), 1)
      f.put(hoop(x, y, z * 1.05, 0, 1.13, 0.01, 0.17, 0.055, 1), 7)
      f.melt(egg(X, Y, Z, 0, 0, 0, 0.31, 0.33, 0.29), 1, 0.03)
      f.melt(egg(X, Y, Z, 0, -0.13, 0.05, 0.27, 0.2, 0.25), 1, 0.06)
      f.melt(ball(X, Y, Z, -0.31, -0.02, 0, 0.075), 1, 0.02); f.melt(ball(X, Y, Z, 0.31, -0.02, 0, 0.075), 1, 0.02)
      f.melt(egg(X, Y, Z, 0, -0.035, 0.31, 0.075, 0.065, 0.075), 1, 0.02)
      // Beard: small rolled pieces around the jaw
      f.melt(egg(X, Y, Z, 0, -0.2, 0.03, 0.285, 0.17, 0.262), 2, 0.012)
      for (let i = -3; i <= 3; i++) { const a = i * 0.36; f.melt(ball(X, Y, Z, Math.sin(a) * 0.25, -0.235 - 0.035 * Math.cos(a), 0.035 + Math.cos(a) * 0.21, 0.07), 2, 0.018) }
      const sm = p.smile ?? 0
      f.put(egg(X, Y + X * X * (-1.3 * sm), Z, 0, -0.135, 0.285, 0.075 + sm * 0.015, 0.014 + sm * 0.03, 0.03), 8)
      // Eyes: white clay, glazed bead. Soft brows above
      for (const s of [-1, 1]) {
        f.put(egg(X, Y, Z, s * 0.11, 0.075, 0.25, 0.06, 0.078, 0.042), 9)
        f.put(ball(X, Y, Z, s * 0.103 + 0.006, 0.072, 0.267, 0.042), 4)
        const b = (p.brow ?? 0) * 0.018
        f.put(roll(X, Y, Z, [s * 0.065, 0.186 + b, 0.262], [s * 0.165, 0.168 + b * 0.6, 0.232], 0.019, 0.015), 2)
      }
      // Knitted hat with a turned-up edge and a bobble
      f.put(Math.max(egg(X, Y, Z, 0, 0.2, -0.03, 0.315, 0.27, 0.3), -(Y - 0.22)), 3)
      const q = Math.atan2(X, Z + 0.03), rib = 0.007 * Math.sin(q * 30)
      f.put(hoop(X, Y - Z * -0.12 + 0.0, Z * 1.05, 0, 0.245, -0.03, 0.282, 0.058 + rib, 1), 7)
      f.put(ball(X, Y, Z, 0, 0.5, -0.04, 0.085 + 0.006 * Math.sin(X * 90) * Math.sin(Y * 90)), 7)
      // Whistle on a cord
      f.put(roll(x, y, z, [-0.13, 1.08, 0.17], [0.0, 0.82, 0.36], 0.014), 8); f.put(roll(x, y, z, [0.13, 1.08, 0.17], [0.0, 0.82, 0.36], 0.014), 8)
      f.put(can(x, z, y, 0, 0.385, 0.765, 0.055, 0.04, 0.012), 5); f.put(brick(x, y, z, 0.07, 0.797, 0.385, 0.065, 0.02, 0.032, 0.01), 5)
    },
  }
}

/** A referee's whistle, seen from the side. In brass, or in raw clay when it is not chosen. */
export const whistle = (on: boolean): Scene => ({
  mats: [on ? { color: BRASS, kind: 'brass' } : { color: '#8d8578' }, on ? { color: '#2a1a12' } : { color: '#5d574f' }], rough: on ? 0 : 1, ground: -0.62,
  map(x, y, z, f) {
    let d = can(x, z, y, -0.3, 0, 0, 0.46, 0.27, 0.06)
    d = Math.min(d, brick(x, y, z, 0.28, 0.31, 0, 0.56, 0.15, 0.25, 0.05))
    f.put(d, 0)
    // The slot and the mouth
    const cut = brick(x, y, z, 0.07, 0.42, 0, 0.09, 0.16, 0.2, 0.01)
    if (-cut > f.d) { f.d = -cut; f.m = 1 }
    f.put(hoop(x, y, z, -0.84, 0.05, 0, 0.11, 0.035, 2), 0)
    f.put(can(x, z, y, -0.3, 0, 0, 0.2, 0.3, 0.02), 0)
  },
})

/** The computer: a small tin player with a wind-up key. */
export const robot: Scene = {
  mats: [{ color: '#b9824a', kind: 'brass' }, { color: BEAD, kind: 'bead' }, { color: '#4b5470' }, { color: '#ece0c8' }, { color: CAP }], rough: 1, ground: 0,
  map(x, y, z, f) {
    f.put(brick(x, y, z, 0, 0.98, 0, 0.44, 0.35, 0.34, 0.13), 0)
    f.put(brick(x, y, z, 0, 0.98, 0.3, 0.35, 0.23, 0.08, 0.06), 2)
    for (const s of [-1, 1]) {
      f.put(ball(x, y, z, s * 0.16, 1.02, 0.36, 0.095), 3); f.put(ball(x, y, z, s * 0.155, 1.02, 0.43, 0.05), 1)
      f.put(can(y, x, z, 0.98, s * 0.46, 0, 0.12, 0.05, 0.03), 0)
      f.put(roll(x, y, z, [s * 0.34, 0.5, 0], [s * 0.5, 0.2, 0.12], 0.085), 0); f.put(ball(x, y, z, s * 0.5, 0.17, 0.13, 0.11), 2)
    }
    f.put(roll(x, y, z, [-0.1, 0.84, 0.385], [0.1, 0.84, 0.385], 0.02), 3)
    f.put(can(x, y, z, 0, 0.62, 0, 0.12, 0.06, 0.02), 0)
    f.put(brick(x, y, z, 0, 0.3, 0, 0.36, 0.3, 0.27, 0.12), 2)
    f.put(can(x, z, y, 0, 0.27, 0.34, 0.11, 0.03, 0.015), 0)
    f.put(roll(x, y, z, [0, 1.3, 0], [0, 1.47, 0], 0.025), 0); f.put(ball(x, y, z, 0, 1.52, 0, 0.07), 4)
  },
}
/** A clay person, as a bust. */
const person = (x: number, y: number, z: number, f: Field, hair: number, shirt: number, skin: number, long: boolean) => {
  f.put(egg(x, y, z, 0, 0.18, 0, 0.44, 0.42, 0.3), shirt); f.melt(egg(x, y, z, 0, 0.05, 0, 0.46, 0.3, 0.32), shirt, 0.05)
  f.put(roll(x, y, z, [0, 0.5, 0], [0, 0.68, 0], 0.13), skin); f.put(hoop(x, y, z, 0, 0.56, 0.01, 0.16, 0.045, 1), 6)
  f.put(egg(x, y, z, 0, 0.97, 0.02, 0.31, 0.34, 0.3), skin)
  f.melt(ball(x, y, z, -0.31, 0.95, 0, 0.07), skin, 0.02); f.melt(ball(x, y, z, 0.31, 0.95, 0, 0.07), skin, 0.02); f.melt(ball(x, y, z, 0, 0.93, 0.33, 0.05), skin, 0.02)
  const cap = Math.max(egg(x, y, z, 0, 1.03, -0.03, 0.35, 0.36, 0.34), -(y - 1.06 + z * 0.35 - 0.02 * Math.sin(x * 22)))
  f.put(cap, hair)
  if (long) { f.melt(egg(x, y, z, -0.29, 0.85, -0.08, 0.11, 0.3, 0.16), hair, 0.03); f.melt(egg(x, y, z, 0.29, 0.85, -0.08, 0.11, 0.3, 0.16), hair, 0.03) }
  for (const s of [-1, 1]) { f.put(egg(x, y, z, s * 0.115, 0.99, 0.275, 0.055, 0.066, 0.04), 7); f.put(ball(x, y, z, s * 0.11, 0.985, 0.3, 0.032), 8) }
  f.put(Math.max(hoop(x, y, z, 0, 0.87, 0.285, 0.085, 0.017, 2), y - 0.845), 9)
}
const FOLK = [{ color: '#3a2a22' }, { color: '#9a5a2c' }, { color: '#2f5b8c' }, { color: CAP }, { color: '#a56b46' }, { color: '#dba47c' }, { color: TRIM }, { color: '#ece0c8' }, { color: BEAD, kind: 'bead' as const }, { color: '#6d2f26' }]
export const people: Scene = {
  mats: FOLK, ground: -0.02,
  map(x, y, z, f) { person(x + 0.46, y, z, f, 0, 2, 4, false); person(x - 0.46, y, z + 0.1, f, 1, 3, 5, true) },
}
/** One person, for a team in a game with up to four. */
export const one: Scene = { mats: FOLK, ground: -0.02, map(x, y, z, f) { person(x, y, z, f, 0, 2, 4, false) } }
/** The ball of the cup: pentagons in dark clay, seams pressed in. */
export const soccer: Scene = {
  mats: [{ color: '#e6d9bf' }, { color: '#33384c' }], ground: -0.8,
  map(x, y, z, f) {
    const l = Math.hypot(x, y, z)
    if (l > 1.1 || l < 0.3) return f.put(l - 0.8, 0)
    const c = 0.9, s = 0.436, n: V = [(x * c + z * s) / l, y / l, (-x * s + z * c) / l], a: V = [n[0], n[1] * 0.94 - n[2] * 0.34, n[1] * 0.34 + n[2] * 0.94], p = panels(a)
    f.put(l - 0.8 + 0.022 * smooth(0.022, 0, p.seam) + (noise3(x * 3, y * 3, z * 3) - 0.5) * 0.02, p.five ? 1 : 0)
  },
}
/** A draw: two clay hands that shake. */
export const shake: Scene = {
  mats: [{ color: '#2f5b8c' }, { color: CAP }, { color: '#dba47c' }, { color: '#a56b46' }, { color: TRIM }],
  map(x, y, z, f) {
    const hand = (s: number, skin: number, sleeve: number) => {
      const X = x * s, Z = z * s
      f.put(roll(X, y, Z, [-1.12, -0.13, 0], [-0.86, -0.06, 0], 0.27, 0.25), sleeve)
      f.put(hoop(y + 0.06 + (X + 0.86) * -0.26, X, Z, 0, -0.84, 0, 0.2, 0.085, 1), 4)
      f.put(roll(X, y, Z, [-0.8, -0.04, 0.02], [-0.42, 0.03, 0.05], 0.18, 0.2), skin)
      f.melt(egg(X, y, Z, -0.18, 0.02, 0.1, 0.34, 0.25, 0.13), skin, 0.08)
      // Thumb over the top, fingers around the other hand
      f.melt(roll(X, y, Z, [-0.3, 0.16, 0.12], [0.08, 0.3, 0.16], 0.085, 0.07), skin, 0.05)
      for (let i = 0; i < 4; i++) f.melt(roll(X, y, Z, [0.0, 0.13 - i * 0.115, 0.14], [0.34 - i * 0.025, 0.1 - i * 0.125, 0.15], 0.07, 0.062), skin, 0.025)
    }
    hand(1, 2, 0); hand(-1, 3, 1)
  },
}
/** A clay cup with a brass band, and the ball in it. For the icon and the title. */
export const cup: Scene = {
  mats: [{ color: '#c9562f' }, { color: BRASS, kind: 'brass' }, { color: '#e6d9bf' }, { color: '#33384c' }, { color: '#3a2018' }], ground: 0,
  map(x, y, z, f) {
    const r = 0.5 + 0.13 * clamp((y - 0.2) / 1.1) + 0.02 * Math.sin(y * 9), wall = Math.hypot(x, z)
    let d = Math.max(wall - r, Math.abs(y - 0.68) - 0.62) ; d = Math.max(d, -Math.max(wall - r + 0.09, 0.2 - y))
    f.put(d * 0.85 - 0.02, 0)
    for (const s of [-1, 1]) f.melt(Math.max(hoop(x, y * 0.82, z, s * 0.6, 0.62, 0, 0.3, 0.075, 2), -(s * x) + 0.5), 0, 0.05)
    f.put(Math.hypot(wall - r - 0.0, Math.max(0, Math.abs(y - 0.36) - 0.05)) - 0.035, 1)
    const Y = y - 1.38, l = Math.hypot(x, Y, z)
    if (l < 0.9) { const n: V = [(x * 0.95 + z * 0.3) / (l || 1), (Y * 0.9 - z * 0.42) / (l || 1), (-x * 0.3 + z * 0.86 + Y * 0.42) / (l || 1)], p = panels(norm(n)); f.put(l - 0.47 + 0.014 * smooth(0.03, 0, p.seam), p.five ? 3 : 2) } else f.put(l - 0.47, 2)
  },
}
