/** Ludo on the training ground: a winding sand path on mown grass, benches as yards, small goals, a die on a mat. Fresh morning. */
import { BufferAttribute, type BufferGeometry, Group, Mesh } from 'three'
import type { Cell, Piece } from '../../../contract.ts'
import { asset, loadTexture } from '../../assets.ts'
import { loadMeshes } from '../../geometry.ts'
import type { Ground, Pose, Shared } from '../../ground.ts'
import type { Colors } from '../../kit.ts'
import { linear, mixed, type V3 } from '../../mesh.ts'
import { clay, type Light } from '../../shade.ts'
import { DEEP, goalAt, GOALS, LUDO, onWay, place, yard } from './layout.ts'
import { pieces } from './pieces.ts'

export { pieces }
export const light: Light = {
  key: LUDO.key, keyColor: [3.05, 2.6, 1.75], sky: [0.42, 0.6, 0.86], bounce: [0.3, 0.38, 0.18], front: [0.3, 0.32, 0.36], rim: [0.75, 0.75, 0.6], haze: [0.62, 0.74, 0.8],
  shadeTint: [0.92, 1.02, 1.08], lightTint: [1.03, 1.01, 0.93], grade: [1.06, 1.06, 0.26, 0.74],
}
const BENCH = LUDO.grass + LUDO.bench + 0.035, CELLS: Cell[] = [...Array.from({ length: 52 }, (_, i) => i), ...[0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3, 4, 5].map((n) => 60 + c * 10 + n)), ...[0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((n) => 100 + c * 10 + n)), 200]
/** Runners on one cell stand closer and a little smaller. */
const SHARE: [number, number][][] = [[], [[0, 0]], [[-0.24, 0.08], [0.24, -0.08]], [[-0.25, 0.18], [0.25, 0.18], [0, -0.22]], [[-0.25, 0.24], [0.25, 0.24], [-0.25, -0.24], [0.25, -0.24]]]
/** Figures turn a little toward the camera, so that faces and shirts can be seen. `way` is -1 on a turned board, where the stage adds half a turn. */
const look = (dx: number, dz: number, way: number) => (way < 0 ? Math.atan2(-dx, -dz + 0.45) + Math.PI : Math.atan2(dx, dz + 0.45))

const PLAIN: V3[] = ['#cfc6b0', '#bdb49c', '#8f8873', '#e6dfca'].map(linear)
function wear(g: BufferGeometry, zones: Uint8Array, kits: Colors[], flip: boolean, floor: boolean) {
  const c = g.getAttribute('color') as BufferAttribute, earth = linear('#a98f66')
  const table = [0, 1, 2, 3].map((corner) => { const real = flip ? (corner + 2) % 4 : corner, k = kits.length === 2 ? (real % 2 ? undefined : kits[real / 2]) : kits[real]; return (k ? [k.a, k.pattern === 'plain' ? mixed(k.a, k.mark, 0.16) : k.a.every((x, i) => Math.abs(x - k.b[i]) < 0.02) ? k.trim : k.b, k.trim, k.mark] : PLAIN).map((x) => (floor ? mixed(x, earth, 0.06) : x)) })
  for (let i = 0; i < c.count; i++) { const to = table[Math.round(zones[i * 3 + 1] / 60)][Math.round(zones[i * 3] / 60)], k = (zones[i * 3 + 2] / 127.5) * (floor ? 0.66 : 0.9); c.setXYZ(i, to[0] * k, to[1] * k, to[2] * k) }
  c.needsUpdate = true
}
const read = (g: BufferGeometry) => Uint8Array.from((g.getAttribute('color') as BufferAttribute).array as Float32Array, (v) => Math.round(Math.sqrt(v) * 255))

export async function open(shared: Shared): Promise<Ground> {
  const [meshes, baked] = await Promise.all([loadMeshes(asset('models/ludo.bin')), loadTexture('textures/ludo.webp', { sharp: 4, down: true })])
  const root = new Group(), floor = clay({ kind: 'floor', relief: shared.asphalt, rough: [0.8, 0.7] }), things = clay({ kind: 'scenery', relief: shared.clay, rough: [0.85, 0.5] }), zones = [read(meshes[2]), read(meshes[3])]
  root.add(new Mesh(meshes[0], floor), new Mesh(meshes[1], things), new Mesh(meshes[2], floor), new Mesh(meshes[3], things)); for (const m of root.children) { m.matrixAutoUpdate = false; m.frustumCulled = false }
  wear(meshes[2], zones[0], [], false, true); wear(meshes[3], zones[1], [], false, false)
  let way = 1
  const facing = (dx: number, dz: number) => look(dx, dz, way)
  const benches = [0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((n) => yard(c, n)))
  return {
    id: 'ludo', root, light, baked, field: LUDO.field, floors: [floor], pieces, size: 0.47, full: 4, cells: CELLS,
    frame: { half: LUDO.half, top: 0.12, pitch: LUDO.pitch, fill: 0.966, angle: 11, shift: -0.004 }, focus: [0, 0, 8.4, 15],
    at: (cell, out) => { const p = place(cell); return out.set(p[0], cell >= 100 && cell < 200 ? BENCH : p[1], p[2]) },
    spot: (cell) => (cell === 200 ? 0.66 : cell < 100 && cell % 10 === 5 && cell >= 60 ? 0.72 : 0.47),
    pose(p: Piece, all: readonly Piece[], out: Pose) {
      const at = place(p.cell); out.pos.set(...at)
      if (p.cell === 200) { out.yaw = 0.22 + (way < 0 ? Math.PI : 0); return }
      if (p.cell >= 100) { out.pos.y = BENCH; const c = Math.floor((p.cell - 100) / 10); out.yaw = c === 1 ? facing(1, 0.3) : c === 3 ? facing(-1, 0.3) : (p.cell % 2 ? 0.25 : -0.25) + (way < 0 ? Math.PI : 0); return }
      const corner = Math.floor(p.cell / 10) - 6, home = p.cell >= 60 && p.cell % 10 === 5
      if (home) { const [x, z] = goalAt(corner), g = GOALS[p.id % 4]; out.pos.set(x + g[0], 0, z + g[1]); out.yaw = g[0] * 0.8 + (way < 0 ? Math.PI : 0); out.size = 0.96; return }
      if (p.cell < 52) { const w = onWay(p.cell); out.yaw = facing(w.dx, w.dz) } else out.yaw = facing(0, corner < 2 ? -1 : 1)
      out.size = 1.1
      const mates = all.filter((x) => x.cell === p.cell), n = Math.min(mates.length, 4); if (n < 2) return
      const i = mates.findIndex((x) => x.id === p.id), s = SHARE[n][Math.max(i, 0) % 4]; out.pos.x += s[0]; out.pos.z += s[1] * DEEP; out.size = n === 2 ? 0.8 : 0.7
    },
    dress(kits, flip) { way = flip ? -1 : 1; wear(meshes[2], zones[0], kits, flip, true); wear(meshes[3], zones[1], kits, flip, false) },
    owner: () => 0,
    pace: { step: { long: 0.26, next: 0.24, high: 0.34 } },
    rest: (seat, n, out) => { const [x, z] = yard(seat * 2 % 4, n % 4); return out.set(x, BENCH, z) },
    show: [...[0, 1].flatMap((seat) => [{ kind: 'runner', seat: seat as 0 | 1, cell: 100 + seat * 20 }, { kind: 'runner', seat: seat as 0 | 1, cell: 101 + seat * 20 }, { kind: 'runner', seat: seat as 0 | 1, cell: seat ? 40 : 11 }, { kind: 'runner', seat: seat as 0 | 1, cell: seat ? 19 : 46 }]), { kind: 'dice6', seat: null, cell: 200 }],
    under: (x, z) => (Math.hypot(x, z) < 0.7 ? LUDO.mat : benches.some(([a, b]) => Math.abs(x - a) < 0.48 && Math.abs(z - b) < 0.5) ? BENCH : 0),
    dispose() { for (const g of meshes) g.dispose(); baked.dispose(); floor.dispose(); things.dispose() },
  }
}
