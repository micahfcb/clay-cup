/**
 * A small mesh kit without Three.js, so that the scripts in art/ and the game use the same one.
 * Each point carries: place, normal, colour (linear light), surface and the place in the relief picture.
 * Surface: [sky it sees, sun it sees, gloss, metal], each 0 to 1. Gloss: 0.15 felt, 0.4 clay, 0.7 wood with oil, 1 glaze.
 */
export type V3 = [number, number, number]
export type Look = { c: V3; gloss?: number; metal?: number; sky?: number; sun?: number }

/** One unit of the world covers this much of the relief picture. */
export const RELIEF = 0.46

export const linear = (hex: string): V3 => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }) as V3
export const mixed = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const dim = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
export const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]

export class Mesh {
  pos: number[] = []; nor: number[] = []; col: number[] = []; surf: number[] = []; uv: number[] = []; /** Place in the picture of the emblems. */ em: number[] = []; idx: number[] = []
  get points() { return this.pos.length / 3 }
  get triangles() { return this.idx.length / 3 }
  point(p: V3, n: V3, l: Look, uv: [number, number] = [0, 0], em: [number, number] = [0, 0]): number {
    this.pos.push(...p); this.nor.push(...n); this.col.push(...l.c); this.surf.push(l.sky ?? 1, l.sun ?? 1, l.gloss ?? 0.4, l.metal ?? 0); this.uv.push(...uv); this.em.push(...em)
    return this.points - 1
  }
  /** Copies another mesh into this one. */
  add(m: Mesh, move: (p: V3) => V3 = (p) => p, turn: (n: V3) => V3 = (n) => n): this {
    const from = this.points
    for (let i = 0; i < m.pos.length; i += 3) { this.pos.push(...move([m.pos[i], m.pos[i + 1], m.pos[i + 2]])); this.nor.push(...turn([m.nor[i], m.nor[i + 1], m.nor[i + 2]])) }
    const put = (to: number[], a: number[]) => { for (const v of a) to.push(v) }
    put(this.col, m.col); put(this.surf, m.surf); put(this.uv, m.uv); put(this.em, m.em)
    for (const i of m.idx) this.idx.push(i + from)
    return this
  }
  /** Turn around the upright axis, then move. Scale is the same in all directions. */
  place(m: Mesh, at: V3, yaw = 0, scale = 1, pitch = 0, roll = 0): this {
    const turn = rotation(yaw, pitch, roll)
    return this.add(m, (p) => { const q = turn(p); return [q[0] * scale + at[0], q[1] * scale + at[1], q[2] * scale + at[2]] }, turn)
  }
  /**
   * A skin over u and v from 0 to 1. The normals come from the shape itself. `paint` gets the middle of each cell for the
   * colour, so that two colours meet in a hard seam. `uv` gives the place in the relief in world units.
   */
  skin(nu: number, nv: number, at: (u: number, v: number) => V3, o: {
    look: (u: number, v: number, p: V3) => Look; uv?: (u: number, v: number, p: V3, part: number) => [number, number]; em?: (u: number, v: number, p: V3, part: number) => [number, number]
    /** Parts of the skin that lie differently in the pictures. Gets the middle of a cell. Needs `seams`. */ part?: (u: number, v: number) => number
    /** The colour belongs to cells, not to points. */ seams?: boolean; flip?: boolean; us?: number[]; vs?: number[]
  }): this {
    const us = o.us ?? Array.from({ length: nu + 1 }, (_, i) => i / nu), vs = o.vs ?? Array.from({ length: nv + 1 }, (_, i) => i / nv), e = 1e-3, seen = new Map<string, number>()
    const get = (i: number, j: number, ci: number, cj: number) => {
      const u = us[i], v = vs[j], p = at(u, v), l = o.look(o.seams ? (us[ci] + us[ci + 1]) / 2 : u, o.seams ? (vs[cj] + vs[cj + 1]) / 2 : v, p)
      const part = o.part?.((us[ci] + us[ci + 1]) / 2, (vs[cj] + vs[cj + 1]) / 2) ?? 0, key = o.seams ? `${i},${j},${part},${l.c.map((x) => x.toFixed(3))},${l.metal ?? 0}` : `${i},${j}`, old = seen.get(key)
      if (old !== undefined) return old
      let du = sub(at(u + e, v), at(u - e, v)), dv = sub(at(u, v + e), at(u, v - e))
      // At a pole one direction has no length: look a little beside it.
      if (Math.hypot(...du) < 1e-7) { const w = v < 0.5 ? v + 4e-3 : v - 4e-3; du = sub(at(u + e, w), at(u - e, w)) }
      if (Math.hypot(...dv) < 1e-7) { const w = u < 0.5 ? u + 4e-3 : u - 4e-3; dv = sub(at(w, v + e), at(w, v - e)) }
      let n = unit(cross(dv, du)); if (o.flip) n = [-n[0], -n[1], -n[2]]
      const t = o.uv?.(u, v, p, part) ?? [p[0], p[2]], id = this.point(p, n, l, [t[0] * RELIEF, t[1] * RELIEF], o.em?.(u, v, p, part))
      seen.set(key, id); return id
    }
    for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) {
      const a = get(i, j, i, j), b = get(i + 1, j, i, j), c = get(i + 1, j + 1, i, j), d = get(i, j + 1, i, j)
      const quad = o.flip ? [a, b, c, a, c, d] : [a, c, b, a, d, c]
      for (let k = 0; k < 6; k += 3) if (!this.flat(quad[k], quad[k + 1], quad[k + 2])) this.idx.push(quad[k], quad[k + 1], quad[k + 2])
    }
    return this
  }
  private flat(a: number, b: number, c: number) { const g = (i: number): V3 => [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]]; return Math.hypot(...cross(sub(g(b), g(a)), sub(g(c), g(a)))) < 1e-9 }
}

export function rotation(yaw: number, pitch = 0, roll = 0): (p: V3) => V3 {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), cz = Math.cos(roll), sz = Math.sin(roll)
  return ([x, y, z]) => { const a = x * cz - y * sz, b = x * sz + y * cz, c = b * cx - z * sx, d = b * sx + z * cx; return [a * cy + d * sy, c, -a * sy + d * cy] }
}
/** A body turned around the upright axis. `line` goes from bottom to top as [radius, height]. */
export function turned(line: [number, number][], sides: number, look: Look | ((angle: number, k: number) => Look), wobble = 0): Mesh {
  const m = new Mesh(), n = line.length - 1
  const at = (u: number, v: number): V3 => {
    const a = u * Math.PI * 2, t = Math.min(Math.max(v, 0), 1) * n, i = Math.min(Math.floor(t), n - 1), f = t - i, r = (line[i][0] + (line[i + 1][0] - line[i][0]) * f) * (1 + wobble * Math.sin(a * 3 + i) * 0.5 + wobble * Math.sin(a * 5 + 2) * 0.5), y = line[i][1] + (line[i + 1][1] - line[i][1]) * f
    return [Math.cos(a) * r, y, Math.sin(a) * r]
  }
  let run = 0; const along = line.map((p, i) => (run += i ? Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0))
  return m.skin(sides, n, at, { look: (u, v) => (typeof look === 'function' ? look(u * Math.PI * 2, v * n) : look), uv: (u, v) => [u * Math.PI * 2 * Math.max(...line.map((p) => p[0])), along[Math.round(v * n)] ?? 0] })
}
/** A round bar through points. `r` may change along the way. Ends are closed with a small dome. */
export function tube(points: V3[], r: number | ((t: number) => number), sides: number, look: Look | ((t: number, p: V3) => Look), capped = true): Mesh {
  const m = new Mesh(), n = points.length, rad = (t: number) => (typeof r === 'number' ? r : r(t)); let side: V3 = [0, 0, 0], run = 0
  const rings: number[][] = []
  const ringAt = (c: V3, dir: V3, R: number, t: number, lean: number) => {
    const up = cross(side, dir), ids: number[] = []
    for (let k = 0; k <= sides; k++) { const a = (k / sides) * Math.PI * 2, d = add([side[0] * Math.cos(a), side[1] * Math.cos(a), side[2] * Math.cos(a)], up, Math.sin(a)); ids.push(m.point(add(c, d, R), unit(add(d, dir, lean)), typeof look === 'function' ? look(t, add(c, d, R)) : look, [(a * Math.max(R, 0.02)) * RELIEF, run * RELIEF])) }
    rings.push(ids)
  }
  for (let i = 0; i < n; i++) {
    const dir = unit(sub(points[Math.min(i + 1, n - 1)], points[Math.max(i - 1, 0)])), t = i / (n - 1)
    if (i === 0) side = unit(cross(Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], dir)); else { side = unit(sub(side, [dir[0] * dot(side, dir), dir[1] * dot(side, dir), dir[2] * dot(side, dir)])); run += Math.hypot(...sub(points[i], points[i - 1])) }
    const R = rad(t)
    if (capped && i === 0) { ringAt(add(points[0], dir, -R * 0.75), dir, R * 0.02, t, -4); ringAt(add(points[0], dir, -R * 0.5), dir, R * 0.75, t, -0.9) }
    ringAt(points[i], dir, R, t, 0)
    if (capped && i === n - 1) { ringAt(add(points[i], dir, R * 0.5), dir, R * 0.75, t, 0.9); ringAt(add(points[i], dir, R * 0.75), dir, R * 0.02, t, 4) }
  }
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) m.idx.push(rings[i][k], rings[i + 1][k + 1], rings[i][k + 1], rings[i][k], rings[i + 1][k], rings[i + 1][k + 1])
  return m
}
/** A smooth way through points, for tubes. */
export function smoothWay(points: V3[], steps = 5): V3[] {
  const out: V3[] = [], at = (i: number) => points[Math.min(Math.max(i, 0), points.length - 1)]
  for (let i = 0; i + 1 < points.length; i++) for (let s = 0; s < steps; s++) { const t = s / steps, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)) as V3) }
  out.push(at(points.length - 1)); return out
}
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export function ball(r: number, rows: number, look: Look | ((p: V3) => Look), squash = 1): Mesh {
  return new Mesh().skin(rows * 2, rows, (u, v) => { const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI; return [Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r * squash, Math.sin(a) * Math.cos(b) * r] },
    { look: (_u, _v, p) => (typeof look === 'function' ? look(p) : look), uv: (u, v) => [u * 6.28 * r, v * 3.14 * r] })
}
/** A block with soft edges. `cuts` splits each face, so that a wobble and baked shade have points to work on. */
export function block(w: number, h: number, d: number, soft: number, look: Look | ((p: V3, n: V3) => Look), cuts: [number, number, number] = [1, 1, 1], uvTurn = false, o: { /** One step per edge instead of two. */ light?: boolean; /** Leaves out faces nobody sees, such as '-y'. */ skip?: string[] } = {}): Mesh {
  const m = new Mesh(), half: V3 = [w / 2, h / 2, d / 2], r = Math.min(soft, ...half.map((x) => x * 0.98))
  const line = (len: number, n: number) => { const a = len / 2, out = o.light ? [-a, -a + r] : [-a, -a + r * 0.3, -a + r]; for (let i = 1; i < n; i++) out.push(-a + r + ((len - 2 * r) * i) / n); if (o.light) out.push(a - r, a); else out.push(a - r, a - r * 0.3, a); return out }
  for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
    if (o.skip?.includes((s < 0 ? '-' : '+') + 'xyz'[axis])) continue
    const A = (axis + 1) % 3, B = (axis + 2) % 3, as = line(half[A] * 2, cuts[A]), bs = line(half[B] * 2, cuts[B]), ids: number[][] = []
    for (const a of as) { const row: number[] = []; for (const b of bs) {
      const q: V3 = [0, 0, 0]; q[axis] = half[axis] * s; q[A] = a; q[B] = b
      const core = q.map((x, i) => Math.min(Math.max(x, -half[i] + r), half[i] - r)) as V3, n = unit(sub(q, core)), p = add(core, n, r)
      const t: [number, number] = axis === 1 ? [p[0], p[2]] : axis === 0 ? [p[2], p[1]] : [p[0], p[1]]
      row.push(m.point(p, n, typeof look === 'function' ? look(p, n) : look, uvTurn ? [t[1] * RELIEF, t[0] * RELIEF] : [t[0] * RELIEF, t[1] * RELIEF]))
    } ids.push(row) }
    for (let i = 0; i + 1 < as.length; i++) for (let j = 0; j + 1 < bs.length; j++) { const a = ids[i][j], b = ids[i + 1][j], c = ids[i + 1][j + 1], e = ids[i][j + 1]; if (s > 0) m.idx.push(a, b, c, a, c, e); else m.idx.push(a, c, b, a, e, c) }
  }
  return m
}
