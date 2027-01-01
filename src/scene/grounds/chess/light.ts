/** Warm high sun from the front left, soft cool shade. */
import type { Light } from '../../shade.ts'
import { STADIUM } from './layout.ts'

export const light: Light = {
  key: STADIUM.key, keyColor: [2.35, 1.95, 1.4], sky: [0.5, 0.58, 0.8], bounce: [0.34, 0.34, 0.28], front: [0.34, 0.34, 0.36], rim: [0.5, 0.45, 0.38], haze: [0.5, 0.52, 0.6],
  shadeTint: [0.96, 0.98, 1.08], lightTint: [1.03, 1, 0.95], grade: [1.06, 1.1, 0.2, 0.74],
}
