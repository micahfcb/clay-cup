/** Reversi on the snow pitch: 64 swept squares of frozen grass, shirts with two sides, a club house with warm windows, firs, a snowman. */
import { Group, Mesh, type BufferGeometry, type ShaderMaterial } from 'three'
import type { Seat } from '../../../contract.ts'
import { asset, loadTexture } from '../../assets.ts'
import { geometry, loadMeshes } from '../../geometry.ts'
import type { Ground, Pieces, Shared } from '../../ground.ts'
import { Mesh as Clay } from '../../mesh.ts'
import { clay, type Light } from '../../shade.ts'
import { dressing, inPile } from './dress.ts'
import { glow } from './glow.ts'
import { ridge, SNOW } from './layout.ts'
import { shirt, SHIRT } from './shirt.ts'

export const light: Light = {
  key: SNOW.key, keyColor: [1.5, 1.42, 1.4], sky: [0.42, 0.56, 0.9], bounce: [0.3, 0.35, 0.46], front: [0.27, 0.26, 0.28], rim: [0.42, 0.4, 0.42], haze: [0.56, 0.64, 0.78],
  shadeTint: [0.9, 0.97, 1.14], lightTint: [1.02, 1, 0.98], grade: [1.12, 1.16, 0.32, 0.62],
}
export const pieces: Pieces = {
  kinds: ['shirt'], careless: 0.07,
  body: () => ({ ...SHIRT, radius: 0.31, weight: 0.5 }),
  // The lower layer wears the other kit. In a menu there is no other kit: the second colour is there, and the shirt is
  // smaller, because the picture is cut to `radius`, which is the shade of a shirt and not its sleeves.
  model(_kind, seat, kit, fine, kits) {
    const other = kits?.[1 - seat], alone = !other || (other.emblem === kit.emblem && other.a.every((x, i) => x === kit.a[i])), m = shirt(seat, kit, alone ? { ...kit, a: kit.trim } : other, fine)
    for (let i = 0; i < m.uv.length; i++) m.uv[i] *= 0.4
    return geometry(alone ? new Clay().place(m, [0, 0.03, 0], 0, 0.64) : m, true)
  },
}
/** A position from the middle of a match, as it looks in the menus. */
const MIDDLE = ['........', '..0.1...', '..001...', '.1100110', '..101000', '...0111.', '..0..1..', '........']
export async function open(shared: Shared): Promise<Ground> {
  const [meshes, baked] = await Promise.all([loadMeshes(asset('models/reversi.bin')), loadTexture('textures/reversi.webp', { sharp: 4, down: true })])
  const root = new Group(), floor = clay({ kind: 'floor', relief: shared.asphalt, rough: [1.05, 0.5] }), things = clay({ kind: 'scenery', relief: shared.clay, rough: [0.8, 0.4] }), lamps = glow()
  const still = (g: BufferGeometry, m: ShaderMaterial) => { const o = new Mesh(g, m); o.matrixAutoUpdate = false; o.frustumCulled = false; root.add(o); return o }
  still(meshes[0], floor); still(meshes[1], things); root.add(lamps)
  let worn: { mesh: Mesh; material: ShaderMaterial }[] = []
  const undress = () => { for (const w of worn) { root.remove(w.mesh); w.mesh.geometry.dispose(); w.material.dispose() } worn = [] }
  return {
    id: 'reversi', root, light, baked, field: SNOW.field, floors: [floor], pieces, size: 0.5,
    frame: { half: [SNOW.half, SNOW.half], top: 0.1, pitch: 58, fill: 0.9, angle: 11, shift: -0.03 },
    cells: Array.from({ length: 64 }, (_, i) => i), full: 0,
    show: MIDDLE.flatMap((row, z) => [...row].flatMap((c, x) => (c === '.' ? [] : [{ kind: 'shirt', seat: Number(c) as Seat, cell: z * 8 + x }]))),
    // 64 and 65 are the piles on the sledges. A new shirt comes from there.
    at(cell, out) { if (cell < 64) return out.set((cell % 8) - 3.5, 0, (cell >> 3) - 3.5); const [x, y, z] = inPile(SNOW.sledge.pile - 1), s = cell === 64 ? 1 : -1; return out.set(x * s, y, z * s) },
    dress(kits, flip) {
      undress()
      kits.slice(0, 2).forEach((k, seat) => { const material = clay({ kind: 'scenery', relief: shared.clay, rough: [0.8, 0.45], emblems: shared.emblems, emblemColor: k.mark }); worn.push({ mesh: still(geometry(dressing(k, kits[1 - seat], seat as Seat, (seat === 0) !== flip ? 1 : -1, 0.6), true), material), material }) })
    },
    // Snow falls around the board, a few pictures a second, like a film made with clay.
    step: (_time, calm) => (calm ? null : 'slow'),
    rest: (_seat, _n, out) => out.set(0, 0, 3.6),
    under: (x, z) => 0.045 * ridge(x, z) * 0.5,
    dispose() { undress(); for (const g of meshes) g.dispose(); lamps.geometry.dispose(); lamps.material.dispose(); baked.dispose(); floor.dispose(); things.dispose() },
  }
}
