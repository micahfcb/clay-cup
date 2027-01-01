/** Numbers of the schoolyard that the picture and the script in art/ share. The grid lies at y 0. The wall stands behind it. */
export const YARD = {
  ball: 0.365,
  /** Front of the blackboard, the middle of its places, and where they are for seat 0. Seat 1 has the mirrored ones. */
  board: -2.02, score: 1.02, places: [-1.56, -1.02, -0.48] as [number, number, number],
  /** The plaster of the wall. */
  wall: -2.2,
  /** Where a new piece appears beside the grid. */
  tray: [2.2, 0.5] as [number, number],
  /** Toward the sun of the late morning: high, from the right, through the leaves of a tree. */
  key: [0.56, 0.84, 0.44] as [number, number, number],
  /** Part of the yard with baked light: smallest x and z, width and depth. */
  field: [-5.6, -2.3, 11.2, 4.5] as [number, number, number, number],
}
