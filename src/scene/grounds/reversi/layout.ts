/** Numbers of the snow pitch that the picture and art/reversi.mjs share. */
export const SNOW = {
  /** Half the width of the board, and of the board with the swept edge. */
  board: 4, half: 4.28,
  /** Toward the brightest part of the clouds: behind on the left. */
  key: [-0.42, 0.84, -0.2] as [number, number, number],
  field: [-9.6, -7.2, 19.2, 13.8] as [number, number, number, number],
  /** Sledges with the shirts that wait: seat 0 always left, seat 1 right, below their names on the screen. `tall`: top of the sledge. */
  sledge: { x: 5.34, z: -0.86, tall: 0.3, pile: 3 },
  /** The cloth with the number of shirts, below each sledge: middle, half width, half depth, and width of a digit. */
  count: { x: 5.34, z: 0.66, w: 0.6, d: 0.47, size: 0.46 },
  /** Neck of the snowman, and how far he looks to the side. */
  snowman: [7.75, 1.08, -1.9] as [number, number, number], turn: -0.42,
  /** The club house: its front wall, its sides, height of the wall and of the ridge. */
  house: { x0: -8.6, x1: -4.98, front: -2.15, back: -5.6, wall: 1.62, ridge: 2.45 },
  /** Windows in the front wall: middle and half width, middle height and half height. */
  panes: [[-5.68, 0.36, 0.86, 0.4], [-7.76, 0.36, 0.86, 0.4]] as [number, number, number, number][],
  /** Lanterns in the snow: x, height of the light, z. */
  lanterns: [[-7.2, 0.33, 0.6]] as [number, number, number][],
}
const soft = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
/** How much snow lies between the swept squares: 0 on the grass, 1 on the ridge. */
export function ridge(x: number, z: number): number {
  const m = Math.max(Math.abs(x), Math.abs(z)); if (m > SNOW.board) return 1
  const e = Math.min(Math.abs(x - Math.round(x)), Math.abs(z - Math.round(z)))
  return soft(0.085, 0.02, e + 0.012 * Math.sin(x * 9 + z * 2) * Math.sin(z * 8 - x))
}
/** Height of the snow: thin lines on the board, a bank around it, and a soft field outside. */
export function snow(x: number, z: number): number {
  const m = Math.max(Math.abs(x), Math.abs(z)), r = Math.hypot(Math.max(Math.abs(x) - 3.7, 0), Math.max(Math.abs(z) - 3.7, 0)) - 0.34
  if (m < SNOW.board + 0.05) return 0.045 * ridge(x, z)
  const lump = 1 + 0.35 * Math.sin(x * 2.1 + z * 1.3) * Math.sin(z * 2.4 - x * 0.7), bank = (z > 4 ? 0.13 : 0.24) * lump * Math.exp(-(((r - 0.3) / 0.27) ** 2))
  return 0.045 + bank + 0.05 * soft(0.3, 1.2, r)
}
