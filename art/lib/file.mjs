/** Writes meshes for src/scene/geometry.ts (see the format there). */
import { statSync, writeFileSync } from 'node:fs'
export function save(file, meshes) {
  const parts = [], put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); parts.push(b); if (b.length % 4) parts.push(Buffer.alloc(4 - b.length % 4)) }
  parts.push(Buffer.from('CLAY')); put(Uint32Array.of(meshes.length)); let triangles = 0
  for (const m of meshes) {
    const n = m.points, box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; triangles += m.triangles
    for (let i = 0; i < m.pos.length; i++) { const k = i % 3; box[k] = Math.min(box[k], m.pos[i]); box[k + 3] = Math.max(box[k + 3], m.pos[i]) }
    put(Uint32Array.of(n, m.idx.length)); put(Float32Array.from(box))
    put(Uint16Array.from(m.pos, (v, i) => Math.round((v - box[i % 3]) / (box[3 + i % 3] - box[i % 3] || 1) * 65535)))
    const four = (a, size, f, T) => { const o = new T(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) o[i * 4 + k] = f(a[i * size + k]); return o }
    const byte = (v) => Math.round(Math.min(Math.max(v, 0), 1) * 255)
    put(four(m.nor, 3, (v) => Math.round(v * 127), Int8Array)); put(four(m.col, 3, (v) => byte(Math.sqrt(v)), Uint8Array)); put(four(m.surf, 4, byte, Uint8Array)); put(Float32Array.from(m.uv))
    put(n > 65535 ? Uint32Array.from(m.idx) : Uint16Array.from(m.idx))
  }
  writeFileSync(file, Buffer.concat(parts)); console.log(file.split('/').slice(-2).join('/'), `${triangles} triangles`, `${Math.round(statSync(file).size / 1024)} kB`)
}
