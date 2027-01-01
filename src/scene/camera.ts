/** The long lens that looks down on a board. It finds its own distance, so that the board fills the screen on every device. */
import { MathUtils, PerspectiveCamera, Vector3 } from 'three'

/** What has to fit: half width, half depth, and how high things stand at the far edge. */
export type Frame = { half: [number, number]; top: number; pitch: number; /** Part of the screen height. */ fill: number; /** Lens: vertical angle. */ angle: number; /** Moves the board up or down, as part of the height. */ shift?: number }
const p = new Vector3()

export function fit(camera: PerspectiveCamera, f: Frame, aspect: number, flat = 0.97) {
  camera.fov = f.angle; camera.aspect = aspect; camera.near = 4; camera.far = 90; camera.updateProjectionMatrix()
  const pitch = MathUtils.degToRad(f.pitch), edge = (z: number, y: number, x = 0) => p.set(x, y, z).project(camera)
  let near = 4, far = 80, mid = 0
  const put = (d: number, at: number) => { camera.position.set(0, Math.sin(pitch) * d, at + Math.cos(pitch) * d); camera.lookAt(0, 0, at); camera.updateMatrixWorld() }
  for (let i = 0; i < 26; i++) {
    const d = (near + far) / 2
    // First bring the middle of the board to the middle of the screen, then look how large it is.
    for (let k = 0; k < 4; k++) { put(d, mid); const a = edge(-f.half[1], f.top).y, b = edge(f.half[1], 0).y; mid -= (((a + b) / 2 - (f.shift ?? 0)) * d * Math.tan(MathUtils.degToRad(f.angle / 2))) / Math.sin(pitch) }
    put(d, mid)
    const tall = (edge(-f.half[1], f.top).y - edge(f.half[1], 0).y) / 2, wide = Math.max(edge(f.half[1], 0, f.half[0]).x, 0)
    if (tall > f.fill || wide > flat) near = d; else far = d
  }
  return { position: camera.position.clone(), target: new Vector3(0, 0, mid), distance: far }
}
