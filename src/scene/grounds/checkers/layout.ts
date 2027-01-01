/** Numbers of the street court that the picture and the scripts in art/ share. */
export const COURT = {
  /** Half the width of the board with its frame, and how far the street lies below the board. */
  half: 4.34, floor: -0.16, wall: 0.7, fence: 4,
  /** Toward the late sun: from the left, a little toward the camera. */
  key: [-0.78, 0.5, 0.26] as [number, number, number],
  /** Part of the floor with baked light: smallest x and z, width and depth. */
  field: [-9.5, -7, 19, 13.5] as [number, number, number, number],
  /** Wooden bench for captured discs. */
  bench: { x: 5.2, z: 0.35, long: 4.3, tall: 0.5, deep: 0.78 },
}
