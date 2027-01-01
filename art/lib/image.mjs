/** Writes pictures: raw pixels to PNG, then to WebP with `cwebp`. */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'

/** rgb: Uint8Array with 3 numbers per pixel. */
export function png(rgb, w, h) {
  const rows = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(rows, y * (w * 3 + 1) + 1)
  const part = (type, data) => {
    const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8)
    b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(rows, { level: 3 })), part('IEND', Buffer.alloc(0))])
}
export function webp(file, rgb, w, h, args = ['-q', '88', '-sharp_yuv', '-m', '6']) {
  const dir = mkdtempSync(join(tmpdir(), 'clay-'))
  writeFileSync(join(dir, 'a.png'), png(rgb, w, h))
  execFileSync('cwebp', ['-quiet', ...args, join(dir, 'a.png'), '-o', file])
  rmSync(dir, { recursive: true })
  console.log(file.split('/').slice(-2).join('/'), `${w}x${h}`, `${Math.round(statSync(file).size / 1024)} kB`)
}
/** Height field (Float32Array, any range) to a picture: red and green are the slope, blue is the height from 0 to 1. */
export function slopes(height, w, h, { strength, wrap = true, blue } = {}) {
  const out = new Uint8Array(w * h * 3)
  const at = wrap ? (x, y) => height[((y + h) % h) * w + ((x + w) % w)] : (x, y) => height[Math.min(Math.max(y, 0), h - 1) * w + Math.min(Math.max(x, 0), w - 1)]
  let low = Infinity, high = -Infinity
  if (!blue) for (const v of height) { if (v < low) low = v; if (v > high) high = v }
  const byte = (v) => Math.round(Math.min(Math.max(v, 0), 1) * 255)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y - 1) - at(x, y + 1)) * strength, l = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 3
    out[i] = byte(dx * l * .5 + .5); out[i + 1] = byte(dy * l * .5 + .5); out[i + 2] = byte(blue ? blue[y * w + x] : (height[y * w + x] - low) / (high - low))
  }
  return out
}
