/**
 * Makes the pictures of the interface: `node art/ui/bake.ts [name ...]`. Needs cwebp.
 * Slabs are stretched in CSS with border-image, so their corners keep their shape.
 */
import { box, relief, type Layer, type Shape } from './lib/relief.ts'
import { scatter } from './lib/noise.ts'
import { save, type Pixels } from './lib/png.ts'
import { title } from './title.ts'
import { march } from './lib/march.ts'
import { SIGN_COLS, SIGN_ORDER } from '../../src/ui/signs.ts'
import { SIGNS } from './signs.ts'
import { coach, cup, one, people, POSES, robot, shake, soccer, whistle } from './things.ts'

const out = new URL('../../public/ui/', import.meta.url).pathname
export const CLAY = { bone: '#d9bf97', night: '#3f455c', fired: '#92341b', pale: '#7d766e', brass: '#cf9a55', wood: '#8a5730' }

type Slab = { w: number; h: number; r: number; color: string; height: number; bevel: number; seed: number; rim?: boolean; prints?: number; scale?: number; q?: number; rough?: number; pad?: number }
/** A hand-cut slab, with an optional band of brushed brass pressed into its edge. */
function slab(s: Slab): Pixels {
  const pad = s.pad ?? 14, W = s.w + pad * 2, H = s.h + pad * 2, c = (i: number, r: number): Shape => box(W / 2, H / 2, s.w / 2 - i, s.h / 2 - i, r)
  const layers: Layer[] = [{ d: c(0, s.r), height: s.height, bevel: s.bevel, pillow: 1.6, color: s.color, prints: scatter(W, H, s.prints ?? 3, 24, s.seed), wobble: 1.1, rough: s.rough }]
  if (s.rim) layers.push(
    { d: c(7, s.r - 7), height: -2, bevel: 1.5, wobble: 0.3, mat: 'clay', color: s.color },
    { d: (x, y) => Math.abs(c(10.2, s.r - 10)(x, y)) - 2.7, height: 3.2, bevel: 2.4, mat: 'brass', color: CLAY.brass, wobble: 0.15 },
  )
  return relief(W, H, layers, { scale: s.scale ?? 1.5, seed: s.seed })
}
const key = { w: 132, h: 132, r: 34, height: 15, bevel: 13, seed: 4, prints: 2 }
const bar = { w: 300, h: 112, r: 36, height: 16, bevel: 14, seed: 9, prints: 4 }

const jobs: Record<string, () => void> = {
  'key': () => save(`${out}key.webp`, slab({ ...key, color: CLAY.night }), 82),
  'key-down': () => save(`${out}key-down.webp`, slab({ ...key, color: CLAY.night, height: 6, bevel: 8 }), 82),
  'key-on': () => save(`${out}key-on.webp`, slab({ ...key, color: CLAY.night, rim: true }), 82),
  'key-dry': () => save(`${out}key-dry.webp`, slab({ ...key, color: CLAY.pale, height: 5, bevel: 7 }), 80),
  'main': () => save(`${out}main.webp`, slab({ ...bar, color: CLAY.fired }), 84),
  'main-down': () => save(`${out}main-down.webp`, slab({ ...bar, color: CLAY.fired, height: 6, bevel: 8 }), 84),
  'bar': () => save(`${out}bar.webp`, slab({ ...bar, color: CLAY.night, seed: 21 }), 82),
  'bar-down': () => save(`${out}bar-down.webp`, slab({ ...bar, color: CLAY.night, seed: 21, height: 6, bevel: 8 }), 82),
  'panel': () => save(`${out}panel.webp`, slab({ w: 620, h: 420, r: 44, color: CLAY.bone, height: 18, bevel: 16, seed: 33, prints: 9, scale: 1.25, pad: 18 }), 78),
  ...Object.fromEntries(Object.entries(POSES).map(([n, p]) => [`coach-${n}`, () => save(`${out}coach-${n}.webp`, march(coach(p), 330, 360, { span: 2.3, cx: 0.04, cy: 0.96, pitch: 12, yaw: -8 }), 82)])),
  'title': () => save(`${out}title.webp`, title(), 86),
  'whistle': () => save(`${out}whistle.webp`, march(whistle(false), 132, 100, { span: 1.35, cx: -0.06, pitch: 22, yaw: 14 }), 82),
  'whistle-on': () => save(`${out}whistle-on.webp`, march(whistle(true), 132, 100, { span: 1.35, cx: -0.06, pitch: 22, yaw: 14 }), 84),
  'robot': () => save(`${out}robot.webp`, march(robot, 220, 200, { span: 1.85, cy: 0.8, pitch: 12, yaw: -14 }), 84),
  'people': () => save(`${out}people.webp`, march(people, 260, 200, { span: 1.78, cy: 0.56, pitch: 10 }), 84),
  'person': () => save(`${out}person.webp`, march(one, 170, 200, { span: 1.78, cy: 0.56, pitch: 10 }), 84),
  'ball': () => save(`${out}ball.webp`, march(soccer, 200, 200, { span: 1.95, cy: -0.06, pitch: 30 }), 84),
  'shake': () => save(`${out}shake.webp`, march(shake, 440, 200, { span: 1.32, pitch: 14 }), 84),
  'cup': () => save(`${out}cup.webp`, march(cup, 300, 340, { span: 2.35, cy: 0.9, pitch: 16, yaw: 10 }), 84),
  'plate': () => save(`${out}plate.webp`, slab({ w: 300, h: 104, r: 30, color: CLAY.bone, height: 11, bevel: 10, seed: 51, prints: 2, rough: 0.8 }), 80),
  'plate-on': () => save(`${out}plate-on.webp`, slab({ w: 300, h: 104, r: 30, color: CLAY.bone, height: 15, bevel: 11, seed: 51, prints: 2, rim: true, rough: 0.8 }), 82),
  'wood': () => {
    const W = 680, H = 480, m = 18, out1 = box(W / 2, H / 2, W / 2 - m, H / 2 - m, 30), inner = box(W / 2, H / 2, W / 2 - m - 26, H / 2 - m - 26, 20)
    save(`${out}wood.webp`, relief(W, H, [{ d: out1, height: 20, bevel: 9, mat: 'wood', color: CLAY.wood, wobble: 0.3 }, { d: inner, height: -11, bevel: 6, mat: 'wood', color: '#6d4324', wobble: 0.2 }], { scale: 1.25, seed: 71 }), 74)
  },
  'plank': () => save(`${out}plank.webp`, relief(900, 110, [{ d: box(450, 52, 436, 34, 7), height: 16, bevel: 6, mat: 'wood', color: CLAY.wood, wobble: 0.5 }], { scale: 1.5, seed: 83 }), 78),
  'brass': () => {
    const pin = (x: number): Layer => ({ d: (a, b) => Math.hypot(a - x, b - 42) - 5, height: 3, bevel: 4, mat: 'brass', color: '#a8793c', wobble: 0 })
    save(`${out}brass.webp`, relief(320, 84, [{ d: box(160, 42, 150, 32, 9), height: 6, bevel: 4, mat: 'brass', color: '#d3a25f', wobble: 0.15 }, pin(24), pin(296)], { scale: 1.5, seed: 61 }), 80)
  },
  'device': () => {
    const a = box(130, 92, 108, 70, 20)
    save(`${out}device.webp`, relief(260, 184, [
      { d: a, height: 15, bevel: 11, color: CLAY.night, prints: scatter(260, 184, 3, 22, 5) },
      { d: box(130, 92, 88, 52, 8), height: -4, bevel: 3, color: CLAY.bone, wobble: 0.4 },
      { d: box(130, 92, 8, 52, 4), height: 0.01, bevel: 3, color: CLAY.bone },
      { d: (x, y) => Math.hypot(x - 100, y - 92) - 21, height: 9, bevel: 8, color: '#a83c1d', wobble: 0.5 },
      { d: (x, y) => Math.hypot(x - 158, y - 92) - 21, height: 9, bevel: 8, color: '#3f5f9a', wobble: 0.5 },
    ], { scale: 1.5, seed: 91 }), 82)
  },
  'signs': () => {
    const names = SIGN_ORDER, cols = SIGN_COLS, cell = 56, rows = Math.ceil(names.length / cols)
    const all: Shape = (x, y) => {
      const c = Math.floor(x / cell), r = Math.floor(y / cell), n = names[r * cols + c]
      return n ? SIGNS[n](x - c * cell - 4, y - r * cell - 4) : 9
    }
    save(`${out}signs.webp`, relief(cols * cell, rows * cell, [{ d: all, height: 3.4, bevel: 2.5, mat: 'brass', color: CLAY.brass, wobble: 0.12 }], { scale: 2.4, seed: 5, shade: 0.9 }), 84)
  },
}
const want = process.argv.slice(2)
for (const name of want.length ? want : Object.keys(jobs)) { const t = Date.now(); jobs[name](); console.log(name, `${Date.now() - t} ms`) }
