/** Numbers of the goal mouth that the picture and the script in art/ share. The goal stands in the x-y plane, and the turf lies at y 0. */
export const GOAL = {
  lanes: 7, rows: 6,
  /** Radius of a ball and of a hole, and the lowest edge of the panel. */
  ball: 0.415, hole: 0.438, foot: 0.4,
  /** The panel from back to front. A ball stands in its hole and bulges out on both sides. */
  back: -0.12, front: 0.17,
  /** Middle of a ball that waits in the cradle above a lane. */
  mouth: 7.36, bar: 6.66, post: 3.83,
  /** Toward the floodlight behind the camera: from the left. */
  key: [-0.52, 0.64, 0.6] as [number, number, number],
  /** Part of the turf with baked light: smallest x and z, width and depth. */
  field: [-11, -8.4, 22, 11.4] as [number, number, number, number],
}
/** Middle of a hole. Row 0 is at the top, lane 0 at the left. 42 to 48 are the cradles above the lanes. */
export const middle = (cell: number): [number, number] => (cell < 42 ? [(cell % 7) - 3, GOAL.foot + 0.5 + (5 - Math.floor(cell / 7))] : [cell - 45, GOAL.mouth])
