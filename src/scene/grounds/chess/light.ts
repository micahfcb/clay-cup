/** Low gold sun from the back left, blue shade. */
import type { Light } from '../../shade.ts'
import { STADIUM } from './layout.ts'

export const light: Light = {
  key: STADIUM.key, keyColor: [3.5, 2.35, 1.15], sky: [0.4, 0.56, 0.98], bounce: [0.34, 0.34, 0.16], front: [0.26, 0.26, 0.3], rim: [0.9, 0.7, 0.45], haze: [0.5, 0.52, 0.7],
  shadeTint: [0.92, 0.97, 1.12], lightTint: [1.06, 1, 0.91], grade: [1.1, 1.06, 0.3, 0.78],
}
