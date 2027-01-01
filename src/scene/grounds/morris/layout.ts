/**
 * Numbers of the rooftop court that the picture and art/morris.mjs share. The court lies in the middle, and two decks for
 * the waiting players hang beside it, a little toward the far side so that the corners stay free for the keys.
 */
export type P = [number, number]
export const ROOF = {
  /** Toward the low sun, from the front left. */ key: [-0.7, 0.62, 0.36] as [number, number, number], field: [-6.9, -5, 13.8, 10] as [number, number, number, number], pitch: 58,
  /** From point to point, and half the width of the court. */ step: 1.13, half: 4.02,
  /** Decks: first and last edge in x, middle and half depth in z. */ deck: [4.42, 6.32] as P, deckZ: -0.82, deckD: 2.32, /** Size of players who wait. */ small: 0.84,
  /** The street far below, where cars go by: height and z. */ street: -7.2,
}
/** Length of the street before the cars repeat. */
export const BLOCK = 30
/** Column and row of the 24 points, in reading order. */
export const POINTS: P[] = [[0, 0], [3, 0], [6, 0], [1, 1], [3, 1], [5, 1], [2, 2], [3, 2], [4, 2], [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3], [2, 4], [3, 4], [4, 4], [1, 5], [3, 5], [5, 5], [0, 6], [3, 6], [6, 6]]
export const point = (cell: number): P => [(POINTS[cell][0] - 3) * ROOF.step, (POINTS[cell][1] - 3) * ROOF.step]
/** Who waits stands in two columns beside the court: side -1 is left. The nearest place to the court empties first. */
export function waiting(side: number, n: number): P {
  const col = n % 2, row = n >> 1, mid = (ROOF.deck[0] + ROOF.deck[1]) / 2
  return [side * (mid + (col ? 0.44 : -0.44)), ROOF.deckZ + (row - 2) * 0.88 + (col ? 0.4 : 0.02)]
}
