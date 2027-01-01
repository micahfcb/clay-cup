/** Numbers of rolled clay. One mesh for all numbers of the ground, and a changed number rewrites only its own part. */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from 'three'
import { RELIEF, tube, type V3 } from '../../mesh.ts'

/** Ways of the finger for each digit, in a field from 0 to 1 wide and 0 to 1.6 deep. */
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n = 9): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] })
const WAYS: [number, number][][][] = [
  [[...arc(0.5, 0.8, 0.43, 0.76, -90, 270, 16)]],
  [[[0.2, 0.36], [0.42, 0.2], [0.6, 0.04], [0.6, 0.8], [0.6, 1.56]]],
  [[...arc(0.5, 0.46, 0.42, 0.42, -165, 30, 8), [0.6, 0.95], [0.3, 1.27], [0.08, 1.54]], [[0.08, 1.54], [0.94, 1.54]]],
  [[...arc(0.46, 0.42, 0.4, 0.38, -150, 80, 9), [0.42, 0.78]], [[0.42, 0.78], ...arc(0.46, 1.16, 0.45, 0.4, -75, 150, 9)]],
  [[[0.66, 0.04], [0.36, 0.56], [0.05, 1.08]], [[0.05, 1.08], [0.97, 1.08]], [[0.72, 0.72], [0.72, 1.56]]],
  [[[0.86, 0.06], [0.2, 0.06]], [[0.2, 0.06], [0.13, 0.68]], [[0.13, 0.68], ...arc(0.46, 1.08, 0.45, 0.47, -105, 145, 11)]],
  [[[0.76, 0.05], [0.42, 0.34], [0.17, 0.72], ...arc(0.5, 1.12, 0.42, 0.43, 190, -170, 14)]],
  [[[0.06, 0.06], [0.94, 0.06]], [[0.94, 0.06], [0.62, 0.72], [0.38, 1.56]]],
  [[...arc(0.5, 0.42, 0.35, 0.37, 90, 450, 13)], [...arc(0.5, 1.16, 0.43, 0.4, -90, 270, 14)]],
  [[...arc(0.5, 0.48, 0.42, 0.43, 10, 370, 14), [0.83, 0.88], [0.58, 1.26], [0.24, 1.55]]],
]
type Part = { pos: number[]; nor: number[]; uv: number[]; idx: number[] }
/** One digit, 1 wide, lying flat with its foot toward the camera, its middle at 0. */
const DIGITS: Part[] = WAYS.map((ways) => {
  const p: Part = { pos: [], nor: [], uv: [], idx: [] }
  for (const w of ways) {
    const line = w.map(([x, y], i) => [x - 0.5, 0.05 + 0.012 * Math.sin(i * 2.3), y - 0.8] as V3), t = tube(line, (k) => 0.118 + 0.01 * Math.sin(k * 11), 6, { c: [1, 1, 1] }), from = p.pos.length / 3
    for (const v of t.pos) p.pos.push(v); for (const v of t.nor) p.nor.push(v); for (const v of t.uv) p.uv.push(v); for (const i of t.idx) p.idx.push(i + from)
  }
  return p
})
const POINTS = Math.max(...DIGITS.map((d) => d.pos.length / 3)), CORNERS = Math.max(...DIGITS.map((d) => d.idx.length))

/** Where a number lies: middle, width of one digit, and the slope of what carries it (height per step along z). */
export type Label = { at: V3; size: number; slope?: number }
export type Numbers = { geometry: BufferGeometry; set(label: number, value: number): void; paint(label: number, c: V3): void }
export function numbers(labels: Label[]): Numbers {
  const slots = labels.length * 2, g = new BufferGeometry(), pos = new Float32Array(slots * POINTS * 3), nor = new Int8Array(slots * POINTS * 3), col = new Float32Array(slots * POINTS * 3), surf = new Uint8Array(slots * POINTS * 4), uv = new Float32Array(slots * POINTS * 2), idx = new Uint16Array(slots * CORNERS), shown = new Map<number, number>()
  for (let i = 0; i < slots * POINTS; i++) surf.set([255, 255, 120, 0], i * 4)
  const put = (name: string, a: Float32Array | Int8Array | Uint8Array, n: number, norm = false) => { const b = new BufferAttribute(a, n, norm); b.setUsage(DynamicDrawUsage); g.setAttribute(name, b) }
  put('position', pos, 3); put('normal', nor, 3, true); put('color', col, 3); put('aSurf', surf, 4, true); put('uv', uv, 2); const index = new BufferAttribute(idx, 1); index.setUsage(DynamicDrawUsage); g.setIndex(index)
  const used: (number[] | null)[] = Array.from({ length: slots }, () => null)
  /** Only the corners of digits that are shown. */
  const pack = () => { let n = 0; used.forEach((u, slot) => { if (u) for (const i of u) idx[n++] = i + slot * POINTS }); g.setDrawRange(0, n); index.needsUpdate = true }
  const digit = (slot: number, l: Label, d: number | null, shift: number) => {
    const from = slot * POINTS; used[slot] = null; if (d === null) return
    used[slot] = DIGITS[d].idx
    const p = DIGITS[d], s = l.size
    for (let i = 0; i < p.pos.length; i += 3) { const x = (p.pos[i] + shift) * s, z = p.pos[i + 2] * s; pos[from * 3 + i] = l.at[0] + x; pos[from * 3 + i + 1] = l.at[1] + p.pos[i + 1] * s + z * (l.slope ?? 0); pos[from * 3 + i + 2] = l.at[2] + z; for (let k = 0; k < 3; k++) nor[from * 3 + i + k] = Math.round(p.nor[i + k] * 127) }
    for (let i = 0; i < p.uv.length; i += 2) { uv[from * 2 + i] = (p.pos[(i / 2) * 3] * s + slot * 0.7) * RELIEF; uv[from * 2 + i + 1] = p.pos[(i / 2) * 3 + 2] * s * RELIEF }
  }
  return {
    geometry: g,
    set(label, value) {
      if (shown.get(label) === value) return; shown.set(label, value); const l = labels[label], tens = Math.floor(value / 10) % 10, ones = value % 10, two = value > 9
      // A 1 is narrow: the pair moves together.
      const gap = two ? (tens === 1 || ones === 1 ? 0.53 : 0.63) : 0
      digit(label * 2, l, two ? tens : null, -gap); digit(label * 2 + 1, l, ones, two ? gap : ones === 1 ? -0.08 : 0)
      for (const a of ['position', 'normal', 'uv']) g.getAttribute(a).needsUpdate = true
      pack()
    },
    paint(label, c) { for (let i = label * 2 * POINTS; i < (label + 1) * 2 * POINTS; i++) col.set(c, i * 3); g.getAttribute('color').needsUpdate = true },
  }
}
