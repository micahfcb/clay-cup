/** Low gold sun from the back left, blue shade. */
import type { Light } from '../../shade.ts'
import { STADIUM } from './layout.ts'

export const light: Light = {
  key: STADIUM.key, keyColor: [3.5, 2.3, 1.12], sky: [0.36, 0.52, 1.02], bounce: [0.3, 0.32, 0.18], front: [0.24, 0.25, 0.32], rim: [0.9, 0.7, 0.45], haze: [0.5, 0.52, 0.7],
  shadeTint: [0.9, 0.96, 1.18], lightTint: [1.06, 1, 0.91], grade: [1.06, 1.08, 0.34, 0.72],
}
