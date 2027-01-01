/** The pieces of ludo: runners in the kits of two to four clubs, and a die of clay. The models of the runners come from art/ludo-runners.mjs. */
import type { BufferGeometry } from 'three'
import type { Seat } from '../../../contract.ts'
import { asset } from '../../assets.ts'
import { geometry, loadMeshes } from '../../geometry.ts'
import type { Body, Pieces } from '../../ground.ts'
import type { Colors } from '../../kit.ts'
import { ball, block, dim, linear, Mesh, type V3 } from '../../mesh.ts'
import { paint } from '../chess/paint.ts'
import { base, calm, FOOT_RADIUS } from './base.ts'

export const DIE = 0.76
const files = await loadMeshes(asset('models/ludo-runners.bin'))

/** In the order of a real die: 1 and 6, 2 and 5, 3 and 4 lie across from each other. */
const SPOTS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] }
const FRONT: Record<number, number> = { 1: 2, 2: 6, 3: 1, 4: 5, 5: 3, 6: 4 }, RIGHT: Record<number, number> = { 1: 3, 2: 3, 3: 5, 4: 1, 5: 1, 6: 5 }
const CREAM = linear('#dfd2b4'), INK = linear('#2a2430'), RED = linear('#c2362b')
function die(value: number, fine: number): Mesh {
  const S = DIE, m = new Mesh(), cuts = fine > 0.7 ? 6 : 3
  m.place(block(S, S, S, 0.15, (_p, n) => { const e = Math.max(...n.map(Math.abs)); return { c: dim(CREAM, 0.9 + 0.1 * e), gloss: 0.55 } }, [cuts, cuts, cuts]), [0, S / 2, 0])
  // Pressed by hand: no side is quite flat.
  for (let i = 0; i < m.pos.length; i += 3) { const [x, y, z] = [m.pos[i], m.pos[i + 1] - S / 2, m.pos[i + 2]], k = 1 + 0.012 * Math.sin(x * 9 + y * 5) + 0.01 * Math.sin(z * 11 - x * 4) - 0.05 * Math.max(0, (Math.hypot(x, y, z) / S) - 0.56); m.pos[i] = x * k; m.pos[i + 1] = Math.max(0, y * k + S / 2); m.pos[i + 2] = z * k }
  const sides: [number, (a: number, b: number, h: number) => V3][] = [[value, (a, b, h) => [a, S / 2 + h, b]], [7 - value, (a, b, h) => [a, S / 2 - h, b]], [FRONT[value], (a, b, h) => [a, S / 2 - b, h]], [7 - FRONT[value], (a, b, h) => [a, S / 2 + b, -h]], [RIGHT[value], (a, b, h) => [h, S / 2 - b, a]], [7 - RIGHT[value], (a, b, h) => [-h, S / 2 - b, a]]]
  sides.forEach(([n, put], k) => { if (k === 1) return; for (const [x, y] of SPOTS[n]) { const one = n === 1, r = one ? 0.125 : 0.082; m.place(ball(r, fine > 0.7 ? 7 : 4, { c: one ? RED : INK, gloss: 0.9 }), put(x * 0.2, y * 0.2, S / 2 - r * 0.62)) } })
  return m
}
/** A flat speck for seats that never throw: the die belongs to nobody and is drawn with seat 0. */
const none = () => { const m = new Mesh(), a = m.point([0, 0, 0], [0, 1, 0], { c: INK }); m.idx.push(a, a, a); return m }

export const pieces: Pieces = {
  kinds: ['runner', ...[1, 2, 3, 4, 5, 6].map((n) => `dice${n}`)], careless: 0, facing: true,
  body: (kind): Body => (kind === 'runner' ? { radius: FOOT_RADIUS, height: 1 } : { radius: DIE * 0.56, height: DIE }),
  model(kind, seat: Seat, kit: Colors, fine: number): BufferGeometry {
    if (kind !== 'runner') return geometry(seat ? none() : die(Number(kind.slice(4)), fine), true)
    const light = fine < 0.8, m = base(seat, kit, !light)
    // Skin and hair differ for each seat.
    paint(m, files[seat * 2 + (light ? 1 : 0)], seat < 2 ? 'rook' : 'bishop', seat, kit)
    // The file looks toward -z, and a model looks toward the camera.
    return geometry(new Mesh().place(calm(m), [0, 0, 0], Math.PI), true)
  },
}
