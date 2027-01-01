/**
 * Numbers of the table in the team bus that the picture and art/dominoes.mjs share, and the way the chain lies.
 * The chain starts in the middle and runs to both sides. At the end of a row it turns: to the right and then toward the
 * viewer, to the left and then away. It gets smaller only when it would leave the table.
 */
export const BUS = {
  /** Toward the sun: high and from the side of the camera, so that no long shade and no glare lies on the table. */
  key: [-0.5, 0.84, 0.3] as [number, number, number], field: [-7.9, -5.2, 15.8, 11.2] as [number, number, number, number], pitch: 56,
  /** Half width, far and near edge of the table, and its corners. */ wide: 6.12, far: -4.62, near: 5.5, round: 0.6,
  /** Middle and half depth of the part for the chain, and its half width. */ mid: -0.14, deep: 3.2, half: 5.62,
  /** Height of the benches at the sides, where the hands of the left and the right seat lie. */ bench: -0.12,
  /** The rack of the own hand: middle, height of its middle, and how it leans toward the viewer. */ rack: 4.28, rise: 0.17, lean: 0.13,
  /** Middle of the far hands and of the pile. */ shelf: -4.0, pile: 4.72, /** Size of tiles that lie in other hands and on the pile. */ small: 0.5,
}
/** Length of the verge outside before it repeats. */
export const PERIOD = 24
/** A tile is 1 wide, 2 long and this high, before it is made smaller. */
export const TALL = 0.3
const GAP = 0.035

export type Laid = { x: number; z: number; /** From the first number to the second one, on the table. */ dx: number; dz: number; size: number }
/** Where a tile lies when its long side points along x or z. */
type Arm = { laid: Laid[]; next: Laid; deep: number }

/** One side of the chain in squares, as if it runs to the right and then toward the viewer. `start`: half the length of the first tile. */
function arm(doubles: boolean[], start: number, most: number): Arm {
  const laid: Laid[] = []; let way = 1, at = start + GAP, row = 0, deep = 1
  const put = (double: boolean): Laid => {
    const left = most - at, turn = left < (double ? 3 + GAP : 2)
    if (!turn) { const long = double ? 1 : 2, x = (at + long / 2) * way; at += long + GAP; deep = Math.max(deep, row + (double ? 1 : 0.5)); return double ? { x, z: row, dx: 0, dz: 1, size: 1 } : { x, z: row, dx: way, dz: 0, size: 1 } }
    // Around the corner: under the last half of the row, and back from its lower half.
    const x = (at - GAP - 0.5) * way, z = row + 1.5 + GAP; row += 2 + GAP; at = -(at - GAP - 1) + GAP; way = -way; deep = Math.max(deep, row + 0.5)
    return { x, z, dx: 0, dz: 1, size: 1 }
  }
  for (const d of doubles) laid.push(put(d))
  // The next place, without leaving a trace.
  return { laid, next: put(false), deep }
}
const SIZES = [0.92, 0.86, 0.8, 0.74, 0.68, 0.62, 0.57, 0.52, 0.48, 0.44, 0.4]
/** The whole chain. `first`: place of the first tile in the list. Gives the tiles, and the places for the next one at both ends. */
export function chain(doubles: boolean[], first: number): { tiles: Laid[]; ends: [Laid, Laid] } {
  const back = (l: Laid): Laid => ({ ...l, x: -l.x, z: -l.z })
  for (const size of SIZES) {
    const most = BUS.half / size, start = doubles[first] ? 0.5 : 1, right = arm(doubles.slice(first + 1), start, most), left = arm(doubles.slice(0, Math.max(first, 0)).reverse(), start, most)
    if (Math.max(right.deep, left.deep) * size > BUS.deep && size !== SIZES.at(-1)) continue
    const middle: Laid = doubles[first] ? { x: 0, z: 0, dx: 0, dz: 1, size: 1 } : { x: 0, z: 0, dx: 1, dz: 0, size: 1 }, real = (l: Laid): Laid => ({ x: l.x * size, z: l.z * size + BUS.mid, dx: l.dx, dz: l.dz, size })
    // On the left side the second number is the one near the middle, so the direction stays the same after the half turn.
    const before = left.laid.map((l) => { const b = back(l); return real({ ...b, dx: l.dx, dz: l.dz }) }).reverse()
    return { tiles: doubles.length ? [...before, real(middle), ...right.laid.map(real)] : [], ends: doubles.length ? [real(back(left.next)), real(right.next)] : [real(middle), real(middle)] }
  }
  throw new Error('no size')
}
/** Places of a hand of `n` tiles: 0 own, 1 left, 2 far, 3 right. */
export function inHand(where: number, i: number, n: number): { x: number; y: number; z: number; yaw: number; lean: number; size: number } {
  const fit = (size: number, room: number, wide = 1.05) => { const step = Math.min(size * wide, room / n); return [step, Math.min(size, step / wide)] }
  if (where === 0) { const [step, size] = fit(0.94, 11.1, 1.14); return { x: (i - (n - 1) / 2) * step, y: BUS.rise, z: BUS.rack, yaw: 0, lean: BUS.lean, size } }
  if (where === 2) { const [step, size] = fit(BUS.small, 8.2); return { x: -0.9 + (i - (n - 1) / 2) * step, y: 0.05, z: BUS.shelf, yaw: 0, lean: 0, size } }
  const side = where === 1 ? -1 : 1, [step, size] = fit(BUS.small, 3.7)
  return { x: side * 6.88, y: BUS.bench + 0.03, z: -0.05 + side * (i - (n - 1) / 2) * step, yaw: (-side * Math.PI) / 2, lean: 0, size }
}
/** The pile: three small towers beside each other. */
export const onPile = (k: number): { x: number; y: number; z: number } => ({ x: BUS.pile + ((k % 3) - 1) * 0.6, y: 0.05 + Math.floor(k / 3) * TALL * BUS.small, z: BUS.shelf + Math.sin(k * 2.3) * 0.04 })
