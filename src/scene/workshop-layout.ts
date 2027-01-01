/** Numbers of the workshop table that the picture and the scripts in art/ share. */
export const WORKSHOP = {
  key: [-0.66, 0.56, -0.24] as [number, number, number],
  field: [-15, -5.5, 24, 11] as [number, number, number, number],
  /** Discs on the table: club, place, turn, tilt, king. Every second one has eight sides. */
  discs: [
    ['barcelona', [0.72, 0, 1.15], 0.1, 0, false], ['realmadrid', [1.75, 0, 1.75], -0.1, 0, false], ['liverpool', [3.95, 0, 0.55], 0.5, 0, false], ['mancity', [3.98, 0.33, 0.53], 0.2, 0, false], ['dortmund', [3.94, 0.66, 0.56], -0.3, 0, false],
    ['juventus', [0.15, 0, -0.35], 0.4, 0, false], ['arsenal', [0.2, 0.33, -0.33], -0.2, 0, false], ['barcelona', [3.3, 0, 2.2], 0.25, 0, true],
  ] as [string, [number, number, number], number, number, boolean][],
}
