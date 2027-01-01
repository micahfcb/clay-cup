/** All pieces on the board, drawn as copies: one draw call for each kind and side. The stage sets the pose of each actor. */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, Euler, type Object3D, Group } from 'three'
import type { Seat } from '../contract.ts'
import type { Pieces, Shared } from './ground.ts'
import type { Colors } from './kit.ts'
import { geometry } from './geometry.ts'
import { ball, mixed } from './mesh.ts'
import { clay } from './shade.ts'

/** A piece as it is seen now. `lean`: tilt around x and z. `flat`: height, 1 is normal; the width follows, so that no clay is lost. */
export type Actor = { kind: string; seat: Seat; pos: Vector3; yaw: number; lean: [number, number]; flat: number; size: number; seed: number; glow: number; dim: number; shown: boolean; /** Drawn a little higher, to be noticed. */ rise: number }
export const actor = (kind: string, seat: Seat, seed: number): Actor => ({ kind, seat, pos: new Vector3(), yaw: 0, lean: [0, 0], flat: 1, size: 1, seed, glow: 0, dim: 1, shown: true, rise: 0 })

/** Radius of the clay ball that a captured piece becomes. Its kind is '_ball'. */
export const BALL = 0.17
const kneaded = (kit: Colors) => geometry(ball(BALL, 9, (p) => { const k = Math.sin(p[0] * 21 + Math.sin(p[1] * 17) * 1.6 + p[2] * 9); return { c: k > 0.35 ? kit.b : k < -0.75 ? kit.trim : mixed(kit.a, kit.b, k > 0.2 ? 0.5 : 0), gloss: 0.5 } }), true)

const matrix = new Matrix4(), turn = new Quaternion(), euler = new Euler(0, 0, 0, 'YXZ'), scale = new Vector3(), place = new Vector3()
export type Troupe = { root: Object3D; draw(actors: Iterable<Actor>): void; dispose(): void }

export function createTroupe(pieces: Pieces, kits: Colors[], shared: Shared, fine: number, most: number): Troupe {
  const root = new Group(), sets = new Map<string, { mesh: InstancedMesh; self: InstancedBufferAttribute }>()
  kits.forEach((kit, seat) => {
    const material = clay({ kind: 'piece', relief: shared.clay, emblems: shared.emblems, emblemColor: kit.mark, rough: [1.5, 1.15] })
    for (const kind of [...pieces.kinds, '_ball']) {
      const g = kind === '_ball' ? kneaded(kit) : pieces.model(kind, seat as Seat, kit, fine, kits), mesh = new InstancedMesh(g, material, most), self = new InstancedBufferAttribute(new Float32Array(most * 4), 4)
      self.setUsage(DynamicDrawUsage); mesh.instanceMatrix.setUsage(DynamicDrawUsage); g.setAttribute('aSelf', self); mesh.frustumCulled = false; mesh.count = 0; root.add(mesh); sets.set(`${seat}${kind}`, { mesh, self })
    }
  })
  return {
    root,
    draw(actors) {
      for (const s of sets.values()) s.mesh.count = 0
      for (const a of actors) {
        const s = a.shown && sets.get(`${a.seat}${a.kind}`); if (!s || s.mesh.count >= most) continue
        const i = s.mesh.count++, wide = a.size / Math.sqrt(a.flat); euler.set(a.lean[0], a.yaw, a.lean[1]); turn.setFromEuler(euler); scale.set(wide, a.size * a.flat, wide)
        s.mesh.setMatrixAt(i, matrix.compose(a.rise ? place.copy(a.pos).setY(a.pos.y + a.rise) : a.pos, turn, scale)); s.self.setXYZW(i, (a.seed * 0.377) % 1, (a.seed * 0.619) % 1, a.glow, a.dim)
      }
      for (const s of sets.values()) { s.mesh.visible = s.mesh.count > 0; if (s.mesh.visible) { s.mesh.instanceMatrix.needsUpdate = true; s.self.needsUpdate = true } }
    },
    dispose() { const seen = new Set(); for (const { mesh } of sets.values()) { mesh.geometry.dispose(); const m = mesh.material as { dispose(): void }; if (!seen.has(m)) { seen.add(m); m.dispose() } mesh.dispose() } root.clear() },
  }
}
