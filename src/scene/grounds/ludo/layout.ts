/**
 * Numbers of the training ground that the picture and art/ludo.mjs share.
 * The way is one winding path of 52 places around two halves. It is even on the screen: a place is as wide as it is deep for
 * the camera, so steps toward the camera are longer in the world. Everything looks the same after half a turn.
 */
type P = [number, number]
const TAU = Math.PI * 2, PITCH = 60
/** From the screen to the floor: depth is seen shorter than width. */
export const DEEP = 1 / Math.sin((PITCH * Math.PI) / 180)

/** Half width and half depth of the way, half the width of a bay, how deep a bay goes in, and the corners. On the screen, in squares. */
const W = 6, H = 4.34, BAY = 1.78, ROUND = 1.15, TIGHT = 0.6
const COUNT = 52, STEP = 0.955

/** A closed way with round corners, as many short pieces. Starts at the near side and runs around as seen from above. */
function way(bay: number): P[] {
  const corners: [number, number, number][] = [
    [BAY, H, TIGHT], [BAY, H - bay, TIGHT], [-BAY, H - bay, TIGHT], [-BAY, H, TIGHT], [-W, H, ROUND], [-W, -H, ROUND],
    [-BAY, -H, TIGHT], [-BAY, -H + bay, TIGHT], [BAY, -H + bay, TIGHT], [BAY, -H, TIGHT], [W, -H, ROUND], [W, H, ROUND],
  ], out: P[] = [], n = corners.length
  corners.forEach(([x, y, r], i) => {
    const before = corners[(i + n - 1) % n], after = corners[(i + 1) % n], to = (q: readonly number[]): P => { const d = Math.hypot(q[0] - x, q[1] - y); return [(q[0] - x) / d, (q[1] - y) / d] }, a = to(before), b = to(after)
    for (let k = 0; k <= 16; k++) { const t = (k / 16) * (TAU / 4), c = 1 - Math.sin(t), s = 1 - Math.cos(t); out.push([x + (a[0] * c + b[0] * s) * r, y + (a[1] * c + b[1] * s) * r]) }
  })
  return out
}
const long = (p: P[]) => p.reduce((n, a, i) => { const b = p[(i + 1) % p.length]; return n + Math.hypot(b[0] - a[0], b[1] - a[1]) }, 0)
const bay = (() => { let a = 1, b = 4; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (long(way(m)) < COUNT * STEP) a = m; else b = m } return a })()
const line = way(bay), total = long(line)
/** A place on the way, `s` counted in steps. Gives the place on the floor and the direction of running. */
export function onWay(s: number): { x: number; z: number; dx: number; dz: number } {
  let rest = ((((s + SHIFT) / COUNT) % 1) + 1) % 1 * total
  for (let i = 0; i < line.length; i++) {
    const a = line[i], b = line[(i + 1) % line.length], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (rest <= l && l > 1e-9) { const t = rest / l, dx = b[0] - a[0], dz = (b[1] - a[1]) * DEEP, d = Math.hypot(dx, dz); return { x: a[0] + dx * t, z: (a[1] + (b[1] - a[1]) * t) * DEEP, dx: dx / d, dz: dz / d } }
    rest -= l
  }
  return { x: line[0][0], z: line[0][1] * DEEP, dx: -1, dz: 0 }
}
/** Steps from the near bay corner to place 0: two steps after the lane of the near corner leaves the way. */
const SHIFT = 1.5

export const LUDO = {
  /** Toward the sun: high, so that shade stays short, and from the side of the camera, so that the floor has no glare. */
  key: [-0.5, 0.84, 0.3] as P3, field: [-11.6, -7.6, 23.2, 14.4] as [number, number, number, number],
  pitch: PITCH, /** Wider than the field, so that the keys and plates at the edges of the screen cover no runner, also on a tablet. */ half: [8.15, H * DEEP + 0.5] as P, /** Half the width of the path, and how far the grass lies below it. */ wide: 0.45, grass: -0.07,
  /** Height of the home of a seat above the grass, and of the mat for the dice. */ bench: 0.1, mat: 0.03, bay, W, H, BAY, step: STEP,
}
type P3 = [number, number, number]

/** Lane of a corner: from the branch straight in. Corner 0 is near, 1 left, 2 far, 3 right. */
const turned = (c: number, x: number, z: number): P => (c >= 2 ? [-x, -z] : [x, z])
export function lane(c: number, k: number): P { const b = onWay((c % 2) * 13 - 2); return turned(c, b.x, b.z - (k + 1) * STEP * DEEP) }
/** Middle of a goal. The four runners stand in two rows. */
export function goalAt(c: number): P { const [x, z] = lane(c % 2, 4); return turned(c, x + (c % 2 ? -0.12 : 0.1), z - 1.4) }
export const GOALS: P[] = [[-0.31, 0.36], [0.31, 0.36], [-0.31, -0.36], [0.31, -0.36]]
/** Size of the homes at the left and the right. They are a little smaller, because on a phone they stand between the plates and the keys. */
export const SIDE = 0.78
/** Four places of a home. Near and far: two rows in the bay. Left and right: a row beside the field. */
export function yard(c: number, n: number): P {
  const near = c % 2 === 0
  return near ? turned(c, (n % 2 ? 0.49 : -0.49), (H - bay + 1.28 + (n >> 1) * 1.12) * DEEP) : turned(c, -7.3, (n - 1.5) * SIDE * DEEP)
}
export const SAFE = [0, 8, 13, 21, 26, 34, 39, 47]
export function place(cell: number): [number, number, number] {
  if (cell < 52) { const p = onWay(cell); return [p.x, 0, p.z] }
  if (cell === 200) return [0, LUDO.mat, 0]
  const c = Math.floor((cell % 100) / 10) - (cell < 100 ? 6 : 0), n = cell % 10
  if (cell < 100) { const p = n < 5 ? lane(c, n) : goalAt(c); return [p[0], 0, p[1]] }
  const p = yard(c, n); return [p[0], LUDO.grass + LUDO.bench, p[1]]
}
