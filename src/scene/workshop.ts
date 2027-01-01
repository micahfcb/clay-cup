/** The workshop table behind the title and the menus. Discs are the real models; one of them sometimes hops, 12 poses per second. */
import { Group, Mesh, Vector3, type Texture } from 'three'
import type { Seat } from '../contract.ts'
import { asset, loadTexture } from './assets.ts'
import { held12 } from './clock.ts'
import { geometry, loadMeshes } from './geometry.ts'
import type { Shared } from './ground.ts'
import { colors } from './kit.ts'
import { disc, DISC, discEmblem } from './pieces/disc.ts'
import type { Shades } from './quads.ts'
import { clay, type Field, type Light } from './shade.ts'
import { actor, createTroupe } from './troupe.ts'
import { WORKSHOP } from './workshop-layout.ts'

const light: Light = { key: WORKSHOP.key, keyColor: [3.6, 2.3, 1.15], sky: [0.3, 0.4, 0.72], bounce: [0.46, 0.27, 0.16], front: [0.24, 0.2, 0.2], rim: [0.7, 0.55, 0.42], haze: [0.3, 0.2, 0.16], shadeTint: [0.97, 0.97, 1.06], lightTint: [1.05, 1, 0.93], grade: [1.08, 1.1, 0.5, 0.78] }
export type Workshop = { root: Group; light: Light; baked: Texture; field: Field; focus: [number, number, number, number]; view(at: 'title' | 'shelf' | 'setup', aspect: number): { position: Vector3; target: Vector3; angle: number }; step(dt: number, calm: boolean): 'fast' | 'slow' | null; shade(s: Shades): void; dispose(): void }

export async function createWorkshop(shared: Shared): Promise<Workshop> {
  const [meshes, baked] = await Promise.all([loadMeshes(asset('models/workshop.bin')), loadTexture('textures/workshop.webp', { sharp: 4, down: true })])
  const root = new Group(), table = clay({ kind: 'floor', relief: shared.clay, rough: [0.55, 0.5] }), things = clay({ kind: 'scenery', relief: shared.clay, rough: [1, 0.55] }), plaster = clay({ kind: 'scenery', relief: shared.clay, rough: [0.3, 0.2] }); root.add(new Mesh(meshes[0], table), new Mesh(meshes[1], things), new Mesh(meshes[2], plaster))
  // One set per club. Every second disc is eight-sided, as in a match.
  const names = [...new Set(WORKSHOP.discs.map((d) => d[0]))], troupe = createTroupe({ kinds: ['man', 'king'], careless: 0, body: () => DISC, emblem: discEmblem, model: (kind, i, kit) => geometry(disc((i % 2) as Seat, kit, kind === 'king', 1), true) }, names.map((club) => colors({ club, away: false })), shared, 1, 2)
  const actors = WORKSHOP.discs.map(([club, at, yaw, tilt, king], i) => { const a = actor(king ? 'king' : 'man', names.indexOf(club) as Seat, i * 1.7); a.pos.set(...at); a.yaw = yaw; a.lean = [0, tilt]; return a }); root.add(troupe.root); troupe.draw(actors)
  const star = actors[actors.length - 1], home = star.pos.clone(), turn = star.yaw; let time = 0, high = 0
  return {
    root, light, baked, field: WORKSHOP.field, focus: [0, 0.6, 4.6, 13],
    view(at, aspect) {
      // The title keeps its upper 40% for the lettering and the lowest quarter in the middle for the button.
      const title = at === 'title', far = title ? 17.5 * Math.max(1, 1.6 / aspect) : 18, a = (title ? 26 : 62) * Math.PI / 180, x = title ? 0 : at === 'shelf' ? -7.6 : -9.2
      const target = new Vector3(x, title ? 1.2 : 0, 0.3 * Number(!title)); return { target, position: new Vector3(x, target.y + Math.sin(a) * far, target.z + Math.cos(a) * far), angle: 20 }
    },
    step(dt, calm) {
      if (calm) return null; time += dt; const t = held12(time % 5.2), k = t < 0.25 ? 0 : (t - 0.25) / 0.75; star.pos.copy(home); star.flat = t < 0.25 ? 1 - t * 0.9 : 1; star.yaw = turn
      if (k > 0 && k < 1) { star.pos.y = 0.85 * 4 * k * (1 - k); star.yaw = turn + k * Math.PI * 2; star.flat = 1.08 } else if (k >= 1 && k < 1.3) star.flat = [0.72, 1.1, 0.95][Math.min(2, Math.floor((k - 1) / 0.11))]
      high = star.pos.y; troupe.draw(actors); return 'slow'
    },
    shade(s) { for (const a of actors) { const b = a === star ? DISC.king : DISC.height; if (a.pos.y < 0.05 || a === star) s.put(a.pos.x, a.pos.z, DISC.radius, a === star ? high : 0, b, a === star ? 1 - 0.5 * Math.min(high, 1) : 0.55, 0.05) } },
    dispose() { for (const g of meshes) g.dispose(); baked.dispose(); table.dispose(); things.dispose(); plaster.dispose(); troupe.dispose(); root.clear() },
  }
}
