/**
 * Mowed grass as clay: short blades that were combed in one direction, with the marks of the roller and a few prints.
 * Writes public/textures/chess/grass.webp (red and green: slope, blue: height). The blades run along v. Run: node art/chess/grass.mjs
 */
import { fileURLToPath } from 'node:url'
import { slopes, webp } from '../lib/image.mjs'
import { fbm, noise, random, smooth } from '../lib/noise.mjs'

const N = 1024, h = new Float32Array(N * N), rand = random(3)
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N; h[y * N + x] = fbm(u * 4, v * 4, 1, 3, 4) * 5 + noise(u * 64, v * 4, 2, 4) * .5 }
/* Blades: thin rolls with a pointed end, each a little above the last. */
for (let k = 0; k < 9000; k++) {
  const cx = rand() * N, cy = rand() * N, L = (.018 + rand() * .022) * N, W = (.0032 + rand() * .0026) * N, lean = (rand() - .5) * .55 + noise(cx / N * 5, cy / N * 5, 7, 5) * .25, tall = .7 + rand() * 1.5, box = Math.ceil(L)
  for (let y = -box; y <= box; y++) { const t = y / L; if (Math.abs(t) > 1) continue; const mid = lean * y + (rand() - .5) * .2, w = W * (1 - t * t * .75) * (t > 0 ? 1 - t * .5 : 1); for (let x = Math.floor(mid - w - 1); x <= mid + w + 1; x++) { const d = Math.abs(x - mid) / w; if (d > 1) continue; const i = ((Math.round(cy + y) % N + N) % N) * N + ((Math.round(cx + x) % N + N) % N), top = tall * (1 - d * d) * (.45 + .55 * smooth(-1, .7, t)) + 1; h[i] = Math.max(h[i] * .55 + top, h[i]) } }
}
webp(fileURLToPath(new URL('../../public/textures/chess/grass.webp', import.meta.url)), slopes(h, N, N, { strength: .42 }), N, N, ['-q', '80', '-sharp_yuv', '-m', '6'])
