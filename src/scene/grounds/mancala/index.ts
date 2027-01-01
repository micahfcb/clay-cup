/** Mancala on the beach: dark hollows in calm sand, a ring, a long cloth with numbers and a goal in the colour of each side, the sea behind. */
import { Group, Mesh, type BufferGeometry, type ShaderMaterial } from 'three'
import type { Ball, Cell, Seat } from '../../../contract.ts'
import { asset, loadTexture } from '../../assets.ts'
import { geometry, loadMeshes } from '../../geometry.ts'
import type { Ground, Pieces, Shared } from '../../ground.ts'
import { Mesh as Clay } from '../../mesh.ts'
import { clay, type Light } from '../../shade.ts'
import { ball } from '../../pieces/balls.ts'
import { RADIUS } from './ball.ts'
import { numbers } from './digits.ts'
import { dressing, ink, LABELS, pennant } from './dress.ts'
import { heapUp, spot } from './heap.ts'
import { BEACH, middle, rim, sand } from './layout.ts'

export const light: Light = {
  key: BEACH.key, keyColor: [3.1, 2.62, 1.86], sky: [0.4, 0.55, 0.72], bounce: [0.36, 0.42, 0.44], front: [0.22, 0.25, 0.25], rim: [0.5, 0.66, 0.66], haze: [0.55, 0.78, 0.8],
  shadeTint: [0.95, 0.97, 1.12], lightTint: [1.03, 1, 0.95], grade: [1.06, 1.14, 0.28, 0.56],
}
export const pieces: Pieces = {
  kinds: ['stone'], careless: 3,
  // Stones belong to nobody. Any other kind is the cloth of a club, for the menus.
  body: (kind) => (kind === 'stone' ? { radius: RADIUS, height: RADIUS * 1.4, weight: 0.3 } : { radius: 0.66, height: 0.08 }),
  // A menu asks for the stone of one side. It gets the cloth with the emblem, as small as a ball, because a ball wears both kits.
  model(kind, seat, kit, fine, kits = [kit], look = 'clay' as Ball) {
    const one = kits.length < 2 || (kits[0].emblem === kits[1].emblem && kits[0].a.every((x, i) => x === kits[1].a[i]))
    return geometry(kind !== 'stone' ? pennant(kit, seat) : one ? new Clay().place(pennant(kit, seat), [0, 0.1, 0], 0, 0.31) : ball(look, fine < 0.9 ? 2 : 3), true)
  },
}
const store = (c: Cell) => c === 6 || c === 13
export async function open(shared: Shared): Promise<Ground> {
  const [meshes, baked] = await Promise.all([loadMeshes(asset('models/mancala.bin')), loadTexture('textures/mancala.webp', { sharp: 4, down: true }), heapUp()])
  const root = new Group(), floor = clay({ kind: 'floor', relief: shared.asphalt, rough: [1.25, 0.7] }), things = clay({ kind: 'scenery', relief: shared.clay, rough: [0.9, 0.5] })
  const still = (g: BufferGeometry, m: ShaderMaterial) => { const o = new Mesh(g, m); o.matrixAutoUpdate = false; o.frustumCulled = false; root.add(o); return o }
  still(meshes[0], floor); still(meshes[1], things)
  const count = numbers(LABELS); still(count.geometry, things)
  let worn: { mesh: Mesh; material: ShaderMaterial }[] = [], turned = false, now: ReadonlyMap<Cell, number> = new Map(Array.from({ length: 14 }, (_, c) => [c, store(c) ? 0 : 4]))
  const undress = () => { for (const w of worn) { root.remove(w.mesh); w.mesh.geometry.dispose(); w.material.dispose() } worn = [] }
  const tell = () => { for (let c = 0; c < 14; c++) count.set(turned ? (c + 7) % 14 : c, now.get(c) ?? 0) }
  return {
    id: 'mancala', root, light, baked, field: BEACH.field, floors: [floor], pieces, size: 0.77,
    frame: { half: BEACH.half, top: 0.3, pitch: 58, fill: 0.9, angle: 11, shift: -0.02 },
    cells: Array.from({ length: 14 }, (_, i) => i), full: 0,
    show: Array.from({ length: 48 }, (_, i) => ({ kind: 'stone', seat: null, cell: i < 24 ? i >> 2 : (i >> 2) + 1, stack: i % 4 })),
    at: (cell, out) => { const [x, z] = middle(cell); return out.set(x, 0, z) },
    pose(p, _all, out) { out.pos.set(...spot(p.cell, p.stack ?? 0)); out.yaw = Math.sin(p.id * 7.7) * 3 },
    spot: () => 0.86, sows: true,
    outline: [[-6.3, 0, -3.15], [6.3, 0, -3.15], [6.3, 0, 3.15], [6.3, -0.16, 3.15], [-6.3, -0.16, 3.15], [-6.3, 0, 3.15]],
    /** A hollow, or the towel with its number. */
    touch({ x, z }, cells) {
      let best: Cell | null = null, d = 1.4; for (const c of cells) { const k = rim(c, x, z); if (k < d) { d = k; best = c } }
      if (best !== null) return best
      const t = BEACH.towel, i = Math.round(x / BEACH.step + 2.5), c = z > 0 ? i : 12 - i; return Math.abs(Math.abs(z) - t.z) < t.d + 0.15 && i >= 0 && i < 6 && cells.includes(c) ? c : null
    },
    pace: { jump: { long: 0.36, next: 0.18, high: 0.85 }, slide: { long: 0.55, next: 0.55, high: 0.9 } },
    dress(kits, flip) {
      undress(); turned = flip
      kits.slice(0, 2).forEach((k, seat) => {
        const near = (seat === 0) !== flip, material = clay({ kind: 'scenery', relief: shared.clay, rough: [0.8, 0.45], emblems: shared.emblems, emblemColor: k.mark }), mesh = still(geometry(dressing(k, seat as Seat, near ? 1 : -1), true), material); worn.push({ mesh, material })
        for (let i = 0; i < 7; i++) count.paint(near ? i : i + 7, ink(k))
      })
      tell()
    },
    tally(counts) { now = new Map(counts); tell() },
    rest: (_seat, _n, out) => out.set(0, 0, 3.6),
    under: (x, z) => { const y = sand(x, z); return y < -0.05 ? y + 0.035 : y },
    dispose() { undress(); for (const g of meshes) g.dispose(); count.geometry.dispose(); baked.dispose(); floor.dispose(); things.dispose() },
  }
}
