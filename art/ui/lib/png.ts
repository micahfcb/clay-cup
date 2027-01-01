/** Writes RGBA pixels as a PNG, and turns it into a WebP with cwebp when a quality is given. */
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'

export type Pixels = { w: number; h: number; data: Uint8ClampedArray }

export function png({ w, h, data }: Pixels): Buffer {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1)
  const chunk = (type: string, body: Buffer) => {
    const out = Buffer.alloc(body.length + 12)
    out.writeUInt32BE(body.length, 0); out.write(type, 4, 'latin1'); body.copy(out, 8)
    out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)) >>> 0, body.length + 8)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

export function save(path: string, px: Pixels, quality?: number) {
  mkdirSync(dirname(path), { recursive: true })
  if (quality === undefined) return writeFileSync(path, png(px))
  const tmp = `${path}.tmp.png`
  writeFileSync(tmp, png(px))
  execFileSync('cwebp', ['-quiet', '-q', String(quality), '-alpha_q', '90', '-m', '6', '-sharp_yuv', tmp, '-o', path])
  rmSync(tmp)
}

/** Averages blocks of n x n pixels. Colours are weighted by their alpha, so that edges stay clean. */
export function shrink(rgba: Float32Array, w: number, h: number, n: number): Pixels {
  const W = Math.floor(w / n), H = Math.floor(h / n), data = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, a = 0
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = ((y * n + j) * w + x * n + i) * 4, k = rgba[o + 3]
      r += rgba[o] * k; g += rgba[o + 1] * k; b += rgba[o + 2] * k; a += k
    }
    const o = (y * W + x) * 4
    if (a > 0) { data[o] = 255 * encode(r / a); data[o + 1] = 255 * encode(g / a); data[o + 2] = 255 * encode(b / a) }
    data[o + 3] = 255 * a / (n * n)
  }
  return { w: W, h: H, data }
}

/** Filmic curve, then sRGB. */
export function encode(x: number) {
  x = Math.max(0, x) * 0.92
  const t = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)
  return t <= 0.0031308 ? t * 12.92 : 1.055 * Math.pow(Math.min(1, t), 1 / 2.4) - 0.055
}
export type Rgb = [number, number, number]
/** '#rrggbb' to linear light. */
export const lin = (hex: string): Rgb => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }) as Rgb
