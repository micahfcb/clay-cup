/**
 * The fine relief of the clay. Two pictures that repeat in both directions:
 *   clay.webp     fingerprints, tool scrapes, dents, soft lumps. For pieces and scenery.
 *   asphalt.webp  pressed grains, roller marks and a few prints. For boards and floors.
 * Red and green: slope. Blue: height, so that grooves can be darker. Run: node art/relief.mjs
 */
import { fileURLToPath } from 'node:url'
import { slopes, webp } from './lib/image.mjs'
import { fbm, noise, random, smooth } from './lib/noise.mjs'

const out = (name) => fileURLToPath(new URL(`../public/textures/${name}.webp`, import.meta.url))
const N = 1024, TAU = Math.PI * 2

/** Adds finger prints. Each is an oval of ridges that run around a core, and the skin has pressed the clay down a little. */
function prints(h, rand, count, { size, ridge, depth, press }) {
  for (let k = 0; k < count; k++) {
    // Spread on a loose grid, so that no place stays empty.
    const g = Math.ceil(Math.sqrt(count)), cx = ((k % g) + .5 + (rand() - .5) * .7) / g * N, cy = (Math.floor(k / g) + .5 + (rand() - .5) * .7) / g * N
    const a = rand() * TAU, c = Math.cos(a), s = Math.sin(a), R = size * (.8 + rand() * .45) * N, wide = .68 + rand() * .12, kind = rand(), power = .55 + rand() * .45, seed = k * 7.3, gap = ridge * N * (.92 + rand() * .2)
    const box = Math.ceil(R * 1.15)
    for (let y = -box; y <= box; y++) for (let x = -box; x <= box; x++) {
      const u = (x * c + y * s) / R, v = (-x * s + y * c) / R / wide, d = Math.hypot(u, v)
      if (d > 1.12) continue
      const X = ((Math.round(cx) + x) % N + N) % N, Y = ((Math.round(cy) + y) % N + N) % N
      const bend = fbm(u * 2 + seed, v * 2, 3, 2) * .16
      // Whorl: rings around the core. Loop: the rings open to one end, as on most fingers.
      const open = kind < .45 ? 0 : 1, uu = open && u > 0 ? u * .18 : u * .9, r = Math.hypot(uu, v * wide * 1.05 + (open ? .1 * u * u : 0)) + bend
      const line = Math.cos(r * R / gap * TAU), skin = smooth(1, .72, d + fbm(u * 3 + seed, v * 3, 9, 2) * .35) * power, gone = smooth(-.55, .1, fbm(u * 5, v * 5 + seed, 1, 2))
      h[Y * N + X] += (line * .5 + .1 * Math.cos(r * R / gap * TAU * 2)) * depth * skin * (.35 + .65 * gone) - press * smooth(1.05, .5, d) * power + press * .5 * Math.exp(-(((d - 1) / .07) ** 2))
    }
  }
}
/** Long shallow marks of a wooden tool, with fine lines along them. */
function scrapes(h, rand, count, depth) {
  for (let k = 0; k < count; k++) {
    const a = rand() * TAU, c = Math.cos(a), s = Math.sin(a), L = (.08 + rand() * .13) * N, W = (.008 + rand() * .016) * N, cx = Math.floor(rand() * N), cy = Math.floor(rand() * N), bend = (rand() - .5) * .5, seed = rand() * 99
    const box = Math.ceil(L * 1.1 + W)
    for (let y = -box; y <= box; y++) for (let x = -box; x <= box; x++) {
      const u = (x * c + y * s) / L, v0 = -x * s + y * c; if (Math.abs(u) > 1) continue
      const w = W * (.55 + .45 * smooth(-1, .2, u)) * (1 + .25 * noise(u * 3, seed, 2)), v = (v0 - bend * L * .6 * u * u) / w; if (Math.abs(v) > 1.6) continue
      const X = ((cx + x) % N + N) % N, Y = ((cy + y) % N + N) % N, ends = smooth(1, .2, Math.abs(u)) * (.6 + .4 * noise(u * 4, seed, 7))
      h[Y * N + X] += depth * ends * (-smooth(1, .55, Math.abs(v)) * (.75 + .35 * noise(v * 4 + seed, u * .7, 5)) + .5 * Math.exp(-(((Math.abs(v) - 1.1) / .2) ** 2)))
    }
  }
}
function dents(h, rand, count, size, depth) {
  for (let k = 0; k < count; k++) {
    const R = size * (.4 + rand()) * N, cx = Math.floor(rand() * N), cy = Math.floor(rand() * N), box = Math.ceil(R * 1.3), up = rand() < .25 ? -1 : 1
    for (let y = -box; y <= box; y++) for (let x = -box; x <= box; x++) {
      const d = Math.hypot(x, y * (1 + .3 * Math.sin(k))) / R; if (d > 1.3) continue
      h[(((cy + y) % N + N) % N) * N + ((cx + x) % N + N) % N] -= up * depth * smooth(1, .2, d)
    }
  }
}
{
  const rand = random(11), h = new Float32Array(N * N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N
    h[y * N + x] = fbm(u * 5, v * 5, 1, 3, 5) * 9 + fbm(u * 48, v * 48, 2, 2, 48) * .9 + noise(u * 220, v * 220, 4, 220) * .22
  }
  scrapes(h, rand, 17, 2.4); prints(h, rand, 25, { size: .115, ridge: .0165, depth: 2.9, press: 2.6 }); dents(h, rand, 60, .008, 1.6)
  webp(out('clay'), slopes(h, N, N, { strength: .24 }), N, N)
}
{
  const rand = random(5), h = new Float32Array(N * N)
  // Grains: the nearest point of a loose grid, twice.
  const grains = (cells, seed) => {
    const pt = (i, j) => { const r = random((((i % cells) + cells) % cells) * 7919 + (((j % cells) + cells) % cells) * 104729 + seed); return [i + .15 + r() * .7, j + .15 + r() * .7, r()] }
    return (u, v) => { const X = Math.floor(u * cells), Y = Math.floor(v * cells); let best = 9, tall = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = pt(X + i, Y + j), d = Math.hypot(u * cells - p[0], v * cells - p[1]); if (d < best) { best = d; tall = p[2] } } return smooth(.62, .1, best) * (.35 + .65 * tall) }
  }
  const big = grains(56, 1), fine = grains(120, 2)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, worn = smooth(-.25, .3, fbm(u * 6, v * 6, 8, 3, 6))
    h[y * N + x] = fbm(u * 4, v * 4, 1, 3, 4) * 10 + big(u, v) * 2.6 * (.35 + .65 * worn) + fine(u, v) * 1.3 + noise(u * 256, v * 256, 4, 256) * .2
  }
  scrapes(h, rand, 9, 1.8); prints(h, rand, 9, { size: .11, ridge: .0165, depth: 2.2, press: 3 }); dents(h, rand, 90, .006, 2.2)
  webp(out('asphalt'), slopes(h, N, N, { strength: .22 }), N, N, ['-q', '82', '-sharp_yuv', '-m', '6'])
}
