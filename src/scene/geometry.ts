/** From the mesh kit to Three.js, and the small binary file that art/ writes for scenery. */
import { BufferAttribute, BufferGeometry } from 'three'
import type { Mesh } from './mesh.ts'

const bytes = (a: number[] | Float32Array, k: number) => { const o = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) o[i] = Math.min(Math.max(Math.round(a[i] * k), 0), 255); return o }

export function geometry(m: Mesh, emblems = false): BufferGeometry {
  const g = new BufferGeometry(), nor = new Int8Array(m.nor.length)
  for (let i = 0; i < nor.length; i++) nor[i] = Math.round(m.nor[i] * 127)
  g.setAttribute('position', new BufferAttribute(new Float32Array(m.pos), 3)); g.setAttribute('normal', new BufferAttribute(nor, 3, true))
  g.setAttribute('color', new BufferAttribute(new Float32Array(m.col), 3)); g.setAttribute('aSurf', new BufferAttribute(bytes(m.surf, 255), 4, true)); g.setAttribute('uv', new BufferAttribute(new Float32Array(m.uv), 2))
  if (emblems) g.setAttribute('aEm', new BufferAttribute(new Float32Array(m.em), 2))
  g.setIndex(new BufferAttribute(m.points > 65535 ? new Uint32Array(m.idx) : new Uint16Array(m.idx), 1))
  return g
}

/**
 * File: "CLAY", then the number of meshes. Each mesh: points, indices, box (6 floats), then places as 16 bit inside the
 * box, normals, colours (square root, 8 bit), surface, relief places as 32 bit floats, indices. Little endian.
 */
export async function loadMeshes(url: string): Promise<BufferGeometry[]> {
  const answer = await fetch(url); if (!answer.ok) throw new Error(`${url}: ${answer.status}`)
  const file = await answer.arrayBuffer(), head = new DataView(file), out: BufferGeometry[] = []
  if (head.getUint32(0, true) !== 0x59414c43) throw new Error(`${url}: not a clay file`)
  let at = 8
  for (let k = head.getUint32(4, true); k > 0; k--) {
    const n = head.getUint32(at, true), ni = head.getUint32(at + 4, true), box = new Float32Array(file, at + 8, 6); at += 32
    const take = <T>(size: number, make: (at: number) => T): T => { const v = make(at); at += Math.ceil(size / 4) * 4; return v }
    const p = take(n * 6, (a) => new Uint16Array(file, a, n * 3)), pos = new Float32Array(n * 3); for (let i = 0; i < pos.length; i++) pos[i] = box[i % 3] + (p[i] / 65535) * (box[3 + (i % 3)] - box[i % 3])
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3))
    g.setAttribute('normal', new BufferAttribute(take(n * 4, (a) => new Int8Array(file, a, n * 4)), 4, true))
    const c = take(n * 4, (a) => new Uint8Array(file, a, n * 4)), col = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) col[i * 3 + j] = (c[i * 4 + j] / 255) ** 2
    g.setAttribute('color', new BufferAttribute(col, 3))
    g.setAttribute('aSurf', new BufferAttribute(take(n * 4, (a) => new Uint8Array(file, a, n * 4)), 4, true)); g.setAttribute('uv', new BufferAttribute(take(n * 8, (a) => new Float32Array(file, a, n * 2)), 2))
    g.setIndex(new BufferAttribute(n > 65535 ? take(ni * 4, (a) => new Uint32Array(file, a, ni)) : take(ni * 2, (a) => new Uint16Array(file, a, ni)), 1)); out.push(g)
  }
  return out
}
