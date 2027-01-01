/** Ludo on the training ground: one clear path on quiet grass, and for each seat a home, a lane and a goal in one solid colour. */
import { BufferAttribute, type BufferGeometry, Group, Mesh } from 'three'
import type { Cell, Piece } from '../../../contract.ts'
import { asset, loadTexture } from '../../assets.ts'
import { loadMeshes } from '../../geometry.ts'
import type { Ground, Pose, Shared } from '../../ground.ts'
import type { Colors } from '../../kit.ts'
import { linear, mixed, type V3 } from '../../mesh.ts'
import { clay, type Light } from '../../shade.ts'
import { DEEP, goalAt, GOALS, LUDO, onWay, place, SIDE, yard } from './layout.ts'
import { pieces } from './pieces.ts'

export { pieces }
export const light: Light = {
  key: LUDO.key, keyColor: [3.05, 2.6, 1.75], sky: [0.42, 0.6, 0.86], bounce: [0.3, 0.38, 0.18], front: [0.3, 0.32, 0.36], rim: [0.75, 0.75, 0.6], haze: [0.62, 0.74, 0.8],
  shadeTint: [0.92, 1.02, 1.08], lightTint: [1.03, 1.01, 0.93], grade: [1.08, 1.06, 0.2, 0.62],
}
const BENCH = LUDO.grass + LUDO.bench + 0.028, CELLS: Cell[] = [...Array.from({ length: 52 }, (_, i) => i), ...[0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3, 4, 5].map((n) => 60 + c * 10 + n)), ...[0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((n) => 100 + c * 10 + n)), 200]
/** Runners on one cell stand closer and a little smaller. */
const SHARE: [number, number][][] = [[], [[0, 0]], [[-0.26, 0], [0.26, 0]], [[-0.26, 0.2], [0.26, 0.2], [0, -0.24]], [[-0.26, 0.25], [0.26, 0.25], [-0.26, -0.25], [0.26, -0.25]]]
/** Figures turn a little toward the camera, so that faces and shirts can be seen. `way` is -1 on a turned board, where the stage adds half a turn. */
const look = (dx: number, dz: number, way: number) => (way < 0 ? Math.atan2(-dx, -dz + 0.45) + Math.PI : Math.atan2(dx, dz + 0.45))

/** A seat that nobody plays has no cloth: its places are pressed into the grass. See `kit` in art/ludo.mjs. */
const BARE: V3[] = ['#31492a', '#31492a', '#31492a', '#31492a', '#395132'].map(linear)
type Cloth = { mesh: BufferGeometry; zones: Uint8Array; all: Uint32Array; /** For each triangle: its corner when it is cloth, or -1 when it stays as a mark in the grass. */ cloth: Int8Array; floor: boolean }
/** An empty seat leaves out everything above the ground, and the cloth on its first place, where the sand shows. */
function read(mesh: BufferGeometry, floor: boolean): Cloth {
  const zones = Uint8Array.from((mesh.getAttribute('color') as BufferAttribute).array as Float32Array, (v) => Math.round(Math.sqrt(v) * 255)), all = Uint32Array.from(mesh.index!.array)
  const cloth = Int8Array.from({ length: all.length / 3 }, (_, t) => { const p = all[t * 3]; return !floor || Math.round(zones[p * 3] / 60) === 1 ? Math.round(zones[p * 3 + 1] / 60) : -1 })
  return { mesh, zones, all, cloth, floor }
}
function wear({ mesh, zones, all, cloth, floor }: Cloth, kits: Colors[], flip: boolean) {
  const c = mesh.getAttribute('color') as BufferAttribute, earth = linear('#77583e'), path = linear('#7b5b41'), worn = [0, 1, 2, 3].map((corner) => { const real = flip ? (corner + 2) % 4 : corner; return kits.length === 2 ? (real % 2 ? undefined : kits[real / 2]) : kits[real] })
  const table = worn.map((k) => (k ? [k.a, k.a, k.a, k.a, path].map((x, i) => (floor && i < 4 ? mixed(x, earth, 0.16) : x)) : BARE))
  for (let i = 0; i < c.count; i++) { const to = table[Math.round(zones[i * 3 + 1] / 60)][Math.round(zones[i * 3] / 60)], k = (zones[i * 3 + 2] / 127.5) * (floor ? 0.66 : 0.9); c.setXYZ(i, to[0] * k, to[1] * k, to[2] * k) }
  c.needsUpdate = true
  const index = mesh.index!; let n = 0; cloth.forEach((corner, t) => { if (corner >= 0 && !worn[corner]) return; for (let k = 0; k < 3; k++) index.setX(n++, all[t * 3 + k]) }); mesh.setDrawRange(0, n); index.needsUpdate = true
}

export async function open(shared: Shared): Promise<Ground> {
  const [meshes, baked] = await Promise.all([loadMeshes(asset('models/ludo.bin')), loadTexture('textures/ludo.webp', { sharp: 4, down: true })])
  const root = new Group(), floor = clay({ kind: 'floor', relief: shared.asphalt, rough: [0.45, 0.3] }), things = clay({ kind: 'scenery', relief: shared.clay, rough: [0.85, 0.5] }), cloths = [read(meshes[2], true), read(meshes[3], false)]
  root.add(new Mesh(meshes[0], floor), new Mesh(meshes[1], things), new Mesh(meshes[2], floor), new Mesh(meshes[3], things)); for (const m of root.children) { m.matrixAutoUpdate = false; m.frustumCulled = false }
  for (const c of cloths) wear(c, [], false)
  let way = 1
  const facing = (dx: number, dz: number) => look(dx, dz, way)
  const benches = [0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((n) => yard(c, n)))
  /** Cells where somebody stands. Marks there are wider than the round foot, because it would cover them. */
  let stands = new Set<Cell>(), known: readonly Piece[] | null = null
  const meet = (all: readonly Piece[]) => { if (all !== known) { known = all; stands = new Set(all.map((p) => p.cell)) } }
  return {
    id: 'ludo', root, light, baked, field: LUDO.field, floors: [floor], pieces, size: 0.47, full: 4, cells: CELLS,
    frame: { half: LUDO.half, top: 0.12, pitch: LUDO.pitch, fill: 0.915, angle: 11, shift: -0.004 }, focus: [0, 0, 8.4, 15],
    at: (cell, out) => { const p = place(cell); return out.set(p[0], cell >= 100 && cell < 200 ? BENCH : p[1], p[2]) },
    // When a person may roll, the die is the clearest thing on the screen. At all other times it is quiet.
    glow: (cell) => (cell === 200 ? 2.4 : 1),
    spot: (cell) => (cell === 200 ? 0.66 : cell < 100 && cell % 10 === 5 && cell >= 60 ? 0.72 : stands.has(cell) ? 0.63 : 0.47),
    pose(p: Piece, all: readonly Piece[], out: Pose) {
      meet(all); const at = place(p.cell); out.pos.set(...at)
      if (p.cell === 200) { out.yaw = 0.22 + (way < 0 ? Math.PI : 0); return }
      if (p.cell >= 100) { out.pos.y = BENCH; const c = Math.floor((p.cell - 100) / 10); if (c % 2) out.size = SIDE; out.yaw = c === 1 ? facing(1, 0.3) : c === 3 ? facing(-1, 0.3) : (p.cell % 2 ? 0.25 : -0.25) + (way < 0 ? Math.PI : 0); return }
      const corner = Math.floor(p.cell / 10) - 6, home = p.cell >= 60 && p.cell % 10 === 5
      if (home) { const [x, z] = goalAt(corner), g = GOALS[p.id % 4]; out.pos.set(x + g[0], 0, z + g[1]); out.yaw = g[0] * 0.8 + (way < 0 ? Math.PI : 0); out.size = 0.74; return }
      if (p.cell < 52) { const w = onWay(p.cell); out.yaw = facing(w.dx, w.dz) } else out.yaw = facing(0, corner < 2 ? -1 : 1)
      out.size = 1.14
      const mates = all.filter((x) => x.cell === p.cell), n = Math.min(mates.length, 4); if (n < 2) return
      const i = mates.findIndex((x) => x.id === p.id), s = SHARE[n][Math.max(i, 0) % 4]; out.pos.x += s[0]; out.pos.z += s[1] * DEEP; out.size = n === 2 ? 0.76 : 0.64
    },
    dress(kits, flip) { way = flip ? -1 : 1; for (const c of cloths) wear(c, kits, flip) },
    owner: () => 0,
    pace: { step: { long: 0.26, next: 0.24, high: 0.34 } },
    rest: (seat, n, out) => { const [x, z] = yard(seat * 2 % 4, n % 4); return out.set(x, BENCH, z) },
    show: [...[0, 1].flatMap((seat) => [{ kind: 'runner', seat: seat as 0 | 1, cell: 100 + seat * 20 }, { kind: 'runner', seat: seat as 0 | 1, cell: 101 + seat * 20 }, { kind: 'runner', seat: seat as 0 | 1, cell: seat ? 40 : 11 }, { kind: 'runner', seat: seat as 0 | 1, cell: seat ? 19 : 46 }]), { kind: 'dice6', seat: null, cell: 200 }],
    under: (x, z) => (Math.hypot(x, z) < 0.7 ? LUDO.mat : benches.some(([a, b]) => Math.abs(x - a) < 0.6 && Math.abs(z - b) < 0.64) ? BENCH : 0),
    dispose() { for (const g of meshes) g.dispose(); baked.dispose(); floor.dispose(); things.dispose() },
  }
}
