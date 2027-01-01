/** Dominoes at the table in the team bus: felt in a walnut rim, leather benches, and a verge that slides past the window. Light and shade pass slowly. */
import { type BufferAttribute, type BufferGeometry, Group, Mesh } from 'three'
import type { Cell, Piece, Seat } from '../../../contract.ts'
import { asset, loadTexture } from '../../assets.ts'
import { loadMeshes } from '../../geometry.ts'
import type { Ground, Pose, Shared } from '../../ground.ts'
import { bright, type Colors } from '../../kit.ts'
import { dim, linear, mixed, type V3 } from '../../mesh.ts'
import { clay, look, type Light } from '../../shade.ts'
import { BUS, chain, inHand, onPile, PERIOD, type Laid } from './layout.ts'
import { pieces } from './pieces.ts'

export { pieces }
export const light: Light = {
  key: BUS.key, keyColor: [2.9, 2.62, 2.05], sky: [0.5, 0.62, 0.8], bounce: [0.42, 0.32, 0.24], front: [0.4, 0.36, 0.34], rim: [0.7, 0.72, 0.7], haze: [0.6, 0.62, 0.62],
  shadeTint: [0.96, 0.99, 1.08], lightTint: [1.03, 1, 0.95], grade: [1.08, 1.07, 0.3, 0.74],
}
/** Cells of the rules. */
const FIRST = 128, LINE = 100, HAND = 200, PLACES = 30, PILE = 400
const CELLS: Cell[] = [...Array.from({ length: 57 }, (_, i) => LINE + i), ...Array.from({ length: PLACES * 4 }, (_, i) => HAND + i), PILE]
/** How fast the verge goes by, and how far apart the shades of trees and posts are. Squares, and squares per second. */
const SPEED = 0.55, WAVE = 11
const PLAIN: V3[] = ['#8a5230', '#97603a', '#7a4628', '#a06a44'].map(linear)

export async function open(shared: Shared): Promise<Ground> {
  const [meshes, baked] = await Promise.all([loadMeshes(asset('models/dominoes.bin')), loadTexture('textures/dominoes.webp', { sharp: 4, down: true })])
  const root = new Group(), floor = clay({ kind: 'floor', relief: shared.asphalt, rough: [0.6, 0.3] }), things = clay({ kind: 'scenery', relief: shared.clay, rough: [0.7, 0.45] }), verge = [0, 1].map(() => new Mesh(meshes[3], things))
  root.add(new Mesh(meshes[0], floor), new Mesh(meshes[1], things), new Mesh(meshes[2], things), ...verge); for (const m of root.children) { m.matrixAutoUpdate = false; m.frustumCulled = false }
  const roll = (way: number) => verge.forEach((m, i) => { m.position.x = (way % PERIOD) - 12 - PERIOD * (1 - i) + (i ? 0 : 0); m.updateMatrix() }); roll(0)

  /* ---------- Cloths in kit colours ---------- */
  const color = meshes[2].getAttribute('color') as BufferAttribute, zones = Uint8Array.from(color.array as Float32Array, (v) => Math.round(Math.sqrt(v) * 255))
  let kits: Colors[] = [], own: Seat = 0, turned = false
  /** Which seat sits where: 0 near, 1 left, 2 far, 3 right. */
  const whose = (where: number) => { const n = kits.length; if (n === 2) return where === 0 ? own : where === 2 ? 1 - own : -1; return where < n ? (own + where) % n : -1 }
  const where = (seat: number) => { const n = Math.max(kits.length, 2), r = (seat - own + n) % n; return n === 2 ? r * 2 : r }
  function wear() {
    const table = [0, 1, 2, 3].map((w) => { const k = kits[whose(w)]; return k ? [k.a, k.pattern === 'plain' ? mixed(k.a, k.mark, 0.3) : k.a.every((x, i) => Math.abs(x - k.b[i]) < 0.02) ? k.trim : k.b, k.trim, k.mark].map((c) => dim(c, 0.6 - 0.22 * Math.min(1, Math.max(0, (bright(c) - 0.3) * 2.5)))) : PLAIN.map((c) => dim(c, 0.6)) })
    for (let i = 0; i < color.count; i++) { const to = table[Math.round(zones[i * 3 + 1] / 60)][Math.round(zones[i * 3] / 60)], k = zones[i * 3 + 2] / 127.5; color.setXYZ(i, to[0] * k, to[1] * k, to[2] * k) }
    color.needsUpdate = true
  }

  /* ---------- Where everything lies now ---------- */
  type Place = { x: number; y: number; z: number; yaw: number; lean: number; size: number; /** Half the width and depth for a touch. */ half: [number, number] }
  const places = new Map<Cell, Place>(); let seen: readonly Piece[] | null = null, key = ''
  const ofChain = (l: Laid): Place => ({ x: l.x, y: 0, z: l.z, yaw: Math.atan2(l.dx, l.dz), lean: 0, size: l.size, half: l.dx ? [l.size, l.size / 2] : [l.size / 2, l.size] })
  function arrange(all: readonly Piece[]) {
    if (all === seen) return; seen = all
    const line = all.filter((p) => p.cell < HAND).sort((a, b) => a.cell - b.cell), hands = [0, 1, 2, 3].map((s) => all.filter((p) => p.cell >= HAND + s * PLACES && p.cell < HAND + (s + 1) * PLACES).sort((a, b) => a.cell - b.cell))
    // The open hand belongs to the viewer, as long as somebody else still hides theirs. At the end, and behind the curtain, the seats stay.
    const open = hands.flatMap((h, s) => (h.some((p) => p.kind !== 'back') ? [s] : [])), hides = hands.some((h, s) => s !== open[0] && h.some((p) => p.kind === 'back'))
    if (open.length === 1 && hides && open[0] !== own) { own = open[0] as Seat; key = ''; wear() }
    const heap = all.reduce((n, p) => n + Number(p.cell === PILE), 0), now = `${line.map((p) => p.cell + p.kind)} ${hands.map((h) => h.map((p) => p.cell)).join('/')} ${kits.length} ${heap}`; if (now === key) return; key = now; places.clear()
    const first = line.findIndex((p) => p.cell === FIRST), c = chain(line.map((p) => p.kind[1] === p.kind[2]), Math.max(first, 0)), left = line.length ? line[0].cell : FIRST + 1
    line.forEach((p, i) => places.set(p.cell, ofChain(c.tiles[i]))); places.set(left - 1, ofChain(c.ends[0])); places.set(line.length ? line[line.length - 1].cell + 1 : FIRST, ofChain(c.ends[1]))
    hands.forEach((h, s) => h.forEach((p, i) => { const q = inHand(where(s), i, h.length), side = Math.abs(Math.sin(q.yaw)) > 0.5; places.set(p.cell, { ...q, half: side ? [q.size, q.size / 2] : [q.size / 2, q.size] }) }))
    // The ring of the pile lies on top of the towers, because they would cover it.
    places.set(PILE, { x: BUS.pile, y: heap ? onPile(heap - 1).y + 0.2 : 0.05, z: BUS.shelf, yaw: 0, lean: 0, size: BUS.small, half: [0.95, 0.65] })
  }
  arrange([])
  return {
    id: 'dominoes', root, light, baked, field: BUS.field, floors: [], pieces, size: 0.5, full: 0, cells: CELLS,
    frame: { half: [6.3, 5.62], top: 0, pitch: BUS.pitch, fill: 0.98, angle: 11, shift: 0 }, focus: [0, 0, 9, 15],
    // Hands stay near the viewer, so a turned board changes nothing here. The stage turns every place, and this turns it back.
    at: (cell, out) => { const p = places.get(cell), s = turned ? -1 : 1; return p ? out.set(p.x * s, p.y, p.z * s) : out.set(0, -40, 0) },
    spot: (cell) => { const p = places.get(cell); return cell === PILE ? 1 : cell >= HAND ? (p?.size ?? 1) * 0.5 : (p?.size ?? 1) * 0.72 },
    // A tile covers a ring, so the tile itself shines. The pile has its ring on top.
    shines: (cell) => cell >= HAND && cell !== PILE,
    pose(p: Piece, all: readonly Piece[], out: Pose) {
      arrange(all); out.still = true
      if (p.cell === PILE) { const q = onPile(p.stack ?? 0); out.pos.set(q.x, q.y, q.z); out.size = BUS.small; out.yaw = 0.05 * Math.sin(p.id * 7.7); return }
      const q = places.get(p.cell); if (!q) return
      out.pos.set(q.x, q.y, q.z); out.yaw = q.yaw + (q.lean ? 0 : 0.018 * Math.sin(p.id * 7.7)); out.lean = [q.lean, 0]; out.size = q.size
    },
    touch(p, cells) {
      const x = turned ? -p.x : p.x, z = turned ? -p.z : p.z; let best: Cell | null = null, d = 0.5
      for (const c of cells) { const q = places.get(c); if (!q) continue; const dx = Math.max(Math.abs(x - q.x) - q.half[0], 0), dz = Math.max(Math.abs(z - q.z) - q.half[1], 0), e = Math.hypot(dx, dz) + 0.05 * Math.hypot(x - q.x, z - q.z); if (e < d) { d = e; best = c } }
      return best
    },
    dress(next, flip) { kits = next; turned = flip; key = ''; if (own >= next.length) own = 0; wear(); if (seen) { const all = seen; seen = null; arrange(all) } },
    owner: (p) => (p.cell >= HAND && p.cell < PILE && p.kind === 'back' ? (Math.floor((p.cell - HAND) / PLACES) as Seat) : p.cell === PILE ? ((p.id % Math.max(kits.length, 1)) as Seat) : 0),
    pace: { step: { long: 0.42, next: 0.44, high: 0.7 } },
    rest: (_seat, n, out) => out.set(BUS.pile, 0.05, BUS.shelf + n * 0.01),
    show: [...['d25', 'd55', 'd51', 'd14', 'd46'].map((kind, i) => ({ kind, seat: null, cell: FIRST - 2 + i })), ...['d03', 'd12', 'd26', 'd34', 'd45', 'd56', 'd66'].map((kind, i) => ({ kind, seat: null, cell: HAND + i })), ...Array.from({ length: 6 }, (_, i) => ({ kind: 'back', seat: null, cell: HAND + PLACES + i })), ...Array.from({ length: 9 }, (_, i) => ({ kind: 'back', seat: null, cell: PILE, stack: i }))],
    outline: [[-6.1, 0, -4.6], [6.1, 0, -4.6], [6.1, 0, 5.4], [6.1, -0.2, 5.5], [-6.1, -0.2, 5.5], [-6.1, 0, 5.4]],
    under: (x, z) => (Math.abs(x) > 6.2 ? BUS.bench + 0.025 : z > 3.3 && z < 5.3 ? BUS.rise + 0.01 - (z - BUS.rack) * Math.tan(BUS.lean) : Math.abs(z - BUS.shelf) < 0.6 ? 0.045 : 0),
    step(time, calm) {
      const t = calm ? 3 : Math.floor(time * 15) / 15; roll(t * SPEED); look.uPass.value.set(-t * SPEED / WAVE, 1 / WAVE, 0.35 / WAVE, 0.6)
      return calm ? null : 'slow'
    },
    dispose() { for (const g of meshes as BufferGeometry[]) g.dispose(); baked.dispose(); floor.dispose(); things.dispose() },
  }
}
