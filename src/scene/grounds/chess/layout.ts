/** Numbers of the stadium that the picture and the scripts in art/chess share. */
export const STADIUM = {
  /** Half the width of the pitch with its touch line, and how far the grass around it lies below. */
  half: 4.3, floor: -0.09,
  /** Toward the sun: high and from the left of the camera. The shade of a piece is short and lies behind it, and the grass does not shine. */
  key: [-0.48, 1, 0.34] as [number, number, number],
  /** Part of the floor with baked light: smallest x and z, width and depth. */
  field: [-10, -6.5, 20, 12.5] as [number, number, number, number],
  /** Two benches for captured pieces, on the right, where the keys and name plates of the screen leave them free. `z`: the middle of each, far one first. */
  bench: { x: 5.1, z: [-1.74, 0.5] as [number, number], long: 2.06, tall: 0.34, deep: 1.08 },
}
