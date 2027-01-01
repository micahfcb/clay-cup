/** Numbers of the workshop table that the picture and the scripts in art/ share. */
export const WORKSHOP = {
  key: [-0.7, 0.56, 0.34] as [number, number, number],
  field: [-15, -5.5, 24, 11] as [number, number, number, number],
  /** Discs on the table: club, place, turn, tilt, king. Every second one has eight sides. */
  discs: [
    ['barcelona', [-0.72, 0.04, -0.5], 0.1, 0, false], ['realmadrid', [0.7, 0.04, -0.35], -0.1, 0, false], ['liverpool', [-2.75, 0, 0.55], 0.5, 0, false], ['mancity', [-2.72, 0.33, 0.53], 0.2, 0, false], ['dortmund', [-2.76, 0.66, 0.56], -0.3, 0, false],
    ['juventus', [4.35, 0, -0.3], 0.4, 0, false], ['arsenal', [4.38, 0.33, -0.28], -0.2, 0, false], ['barcelona', [2.15, 0, 2.75], 0.2, 0, true],
  ] as [string, [number, number, number], number, number, boolean][],
}
