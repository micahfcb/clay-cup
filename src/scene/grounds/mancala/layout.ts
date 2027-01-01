/** Numbers of the beach that the picture and art/mancala.mjs share. */
export const BEACH = {
  /** Distance of two pits, distance of the rows from the middle, half width and half depth of a pit, and how deep it is. */
  step: 1.42, row: 1.24, pit: [0.63, 0.7] as [number, number], deep: 0.36,
  /** The long hollow in a goal: distance from the middle, half width, half depth, how deep. */
  store: { x: 5.16, w: 0.62, d: 1.82, deep: 0.32 },
  /** The goal frame: its line, the foot of the net behind it, half its length, its height. */
  goal: { line: 4.44, back: 6.0, half: 2.02, tall: 0.96, roof: 1.16 },
  /** Towels with the numbers: distance from the middle, half width and half depth. */
  towel: { z: 2.44, w: 0.62, d: 0.39 }, /** Cloth with emblem and number on the roof of a goal. */ banner: { x: 5.02, z: -1.16, w: 0.55, d: 0.74 },
  half: [6.1, 3.04] as [number, number],
  /** Toward the high sun: from the right, a little from the sea. */
  key: [0.52, 0.82, -0.14] as [number, number, number],
  /** Part of the floor with baked light: smallest x and z, width and depth. */
  field: [-9.6, -8.4, 19.2, 15.6] as [number, number, number, number],
}
const soft = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }

/** Middle of a cell: 0 to 5 near row from the left, 6 goal on the right, 7 to 12 far row from the right, 13 goal on the left. */
export function middle(cell: number): [number, number] {
  if (cell === 6) return [BEACH.store.x, 0]
  if (cell === 13) return [-BEACH.store.x, 0]
  return cell < 6 ? [(cell - 2.5) * BEACH.step, BEACH.row] : [(9.5 - cell) * BEACH.step, -BEACH.row]
}
/** How far outside a hollow a place is: 0 in its middle, 1 at its rim. */
export function rim(cell: number, x: number, z: number): number {
  const [cx, cz] = middle(cell)
  if (cell === 6 || cell === 13) { const s = BEACH.store, r = s.w, over = Math.max(Math.abs(z - cz) - (s.d - r), 0); return Math.hypot(x - cx, over) / r }
  return Math.hypot((x - cx) / BEACH.pit[0], (z - cz) / BEACH.pit[1])
}
/** Height of the sand in and around the hollows. 0 is the flat beach. */
export function sand(x: number, z: number): number {
  let y = 0
  for (let c = 0; c < 14; c++) {
    const k = rim(c, x, z), store = c === 6 || c === 13
    if (k < 1.02) y -= (store ? BEACH.store.deep : BEACH.deep) * (1 - soft(0.36, 1.02, k))
    const e = (k - 1.1) / (store ? 0.13 : 0.11); if (Math.abs(e) < 3) y += 0.034 * Math.exp(-e * e)
  }
  return y
}
/** Where the water begins. */
export const shore = (x: number) => -3.98 + 0.17 * Math.sin(x * 0.55 + 0.6) + 0.05 * x + 0.06 * Math.sin(x * 1.7)
