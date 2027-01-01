/**
 * The snow pitch for reversi: 64 swept squares of frozen grass between lines of snow, a club house with warm windows, firs,
 * and a snowman, with baked light from a cloudy sky. Writes public/models/reversi.bin (1: snow and grass, 2: scenery) and
 * public/textures/reversi.webp (red: sun, green: sky, blue: pale frost above the middle, dark below). Run: node art/reversi.mjs [fast]
 */
import { fileURLToPath } from 'node:url'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { webp } from './lib/image.mjs'
import { fbm, smooth } from './lib/noise.mjs'
import { ball, clay, dim, linear, Mesh, mixed, noise, random, soccerBall, TAU, weeds } from './lib/things.mjs'
import { BLUE, broom, fence, fir, house, lantern, robin, shovel, sledge, snowman, SNOW as WHITE } from './reversi-things.mjs'
import { ridge, snow, SNOW } from '../src/scene/grounds/reversi/layout.ts'

const { key, field, board: B } = SNOW, fast = process.argv.includes('fast'), rand = random(12), count = {}
const floor = new Mesh(), things = new Mesh(), H = SNOW.house
const outside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) - B
/** Drifts of snow outside the board. Paths are trodden flat. */
function land(x, z) {
  const o = smooth(.55, 1.9, outside(x, z)), path = Math.exp(-(((x + 6.4 + .3 * Math.sin(z)) / .62) ** 2)) * smooth(-2.4, -1.4, z), flat = Math.max(...[1, -1].map((s) => Math.exp(-(((x - s * SNOW.sledge.x) / .75) ** 2) - ((z - s * SNOW.sledge.z) / 1) ** 2)))
  return snow(x, z) + o * (fbm(x * .55, z * .55, 4, 3) * .42 + .1) * (1 - .8 * path) * (1 - flat) + .25 * smooth(6.6, 9, Math.abs(x)) + .3 * smooth(-5, -7, z)
}
const GRASS = [linear('#294d3d'), linear('#37624b')], lampAt = [...SNOW.lanterns.map(([x, , z]) => [x, z + .1, 1]), ...SNOW.panes.map(([x]) => [x, H.front + .75, 1.9])]
/** Warm light of lamps and windows on the snow. */
const warm = (x, z) => Math.min(1, lampAt.reduce((s, [a, b, r]) => s + 1.1 * Math.exp(-(((x - a) / r) ** 2 + ((z - b) / r / .8) ** 2) * 1.4), 0))
{
  const cell = [0, .03, .065, .11, .5, .89, .935, .97], xs = [], zs = []
  const outer = (from, to) => { const out = []; for (let p = from; p < to - .02; p += Math.abs(p) > 5.2 ? .36 : .15) out.push(p); return out }
  for (const [list, a, b] of [[xs, field[0], field[0] + field[2]], [zs, field[1], field[1] + field[3]]]) { list.push(...outer(a, -B)); for (let i = 0; i < 8; i++) for (const c of cell) list.push(i - B + c); list.push(B, ...outer(B + .05, b), b) }
  const ids = zs.map((z) => xs.map((x) => {
    const e = .01, y = land(x, z), nx = -(land(x + e, z) - land(x - e, z)) / 2 / e, nz = -(land(x, z + e) - land(x, z - e)) / 2 / e, l = Math.hypot(nx, 1, nz), on = outside(x, z) < .03, k = on ? ridge(x, z) : 1
    const i = Math.floor(x + 4), j = Math.floor(z + 4), tone = GRASS[(i + j) & 1], grass = dim(tone, 1 + .12 * noise(i * 3.1, j * 5.3)), w = warm(x, z), drift = smooth(-.1, .12, land(x, z) - .2)
    let c = mixed(grass, WHITE, smooth(.25, .7, k) * .7); if (!on) c = mixed(mixed(BLUE, WHITE, .55 + .45 * drift), linear('#ffb866'), w * .8)
    return floor.point([x, y, z], [nx / l, 1 / l, nz / l], { c, gloss: on && k < .5 ? .2 : .42 }, [x * .46 + .1, z * .46])
  }))
  for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < xs.length; i++) { const a = ids[j][i], b = ids[j][i + 1], c = ids[j + 1][i + 1], d = ids[j + 1][i]; if ((i + j) & 1) floor.idx.push(a, c, b, a, d, c); else floor.idx.push(a, d, b, b, d, c) }
}
/* Four training discs on the crossings where players look first. */
for (const x of [-2, 2]) for (const z of [-2, 2]) things.place(ball(.075, 6, clay('#f0772a', .6), .55), [x, .05, z])

const put = (name, m, x, z, yaw = 0, scale = 1, y = 0, pitch = 0, roll = 0) => { count[name] = (count[name] ?? 0) + m.triangles; things.place(m, [x, land(x, z) + y, z], yaw, scale, pitch, roll) }
{ const h = house(H, SNOW.panes, rand); count.house = h.triangles; things.add(h) }
for (const s of [1, -1]) put('sledge', sledge(1.5, SNOW.sledge.tall), s * SNOW.sledge.x, s * SNOW.sledge.z, s > 0 ? .06 : -.05)
put('fir', fir(3.1, rand), 6.55, -3.35); put('fir', fir(2.2, rand, 4), 5.35, -4.35, 1); put('fir', fir(3.6, rand), 8.3, -1.2, 2); put('fir', fir(2.5, rand, 4), 8.2, 2.9, 3); put('fir', fir(2.3, rand, 4), -8.3, 2.2, 4); put('fir', fir(1.5, rand, 4), -7.5, 4.3, 5)
put('snowman', snowman(), SNOW.snowman[0], SNOW.snowman[2], SNOW.turn, .98, -.03); for (const [x, , z] of SNOW.lanterns) put('lantern', lantern(), x, z, x, 1, -.02)
put('shovel', shovel(), 4.98, 3.75, -.5, .9, -.12, -.3, .12); put('broom', broom(), -5.75, 3.55, 1.15, .95)
put('ball', soccerBall(.3, clay('#f0842c', .5), clay('#2b2b33', .5), 3), -5.15, .78, .4, 1, .25, .5); put('robin', robin(), 1.6, -4.48, 2.3, 1, .0); put('robin', robin(), -4.52, 3.3, -.5, .95, .0)
put('fence', fence(7, rand), 5.15, 4.9, .1)
for (const [x, z] of [[-5.05, 4.5], [6.9, .6], [-7.2, -.2], [6.1, 2.6]]) put('grass', weeds(rand, 7, .45, ['#b6a878', '#9a8c62']), x, z)
for (let i = 0; i < 26; i++) { const a = rand() * TAU, r = 4.5 + rand() * 1.2, x = Math.cos(a) * r * 1.05, z = Math.sin(a) * r; if (outside(x, z) > .35) put('lumps', ball(.05 + rand() * .1, 4, { c: WHITE, gloss: .5 }, .75), x, z, 0, 1, .01) }
/* ---------- Made by hand ---------- */
for (let i = 0; i < things.pos.length; i += 3) { const [x, y, z] = [things.pos[i], things.pos[i + 1], things.pos[i + 2]]; if (outside(x, z) < .2) continue; things.pos[i] += noise(x * 1.4, z * 1.4, y * 2 + 1) * .03; things.pos[i + 1] += noise(x * 1.5, z * 1.5, 60) * .015; things.pos[i + 2] += noise(x * 1.4, z * 1.4, y * 2 + 30) * .03 }

/* ---------- Light: a bright place in the clouds, so its shade is wide and soft ---------- */
const o = { key, wide: .2, suns: fast ? 16 : 48, skies: fast ? 20 : 64, far: 4 }
{
  const { sun, sky } = await bake(new Mesh().add(things).add(floor), things.pos, things.nor, { ...o, lift: .015 })
  for (let i = 0; i < things.points; i++) { things.surf[i * 4] *= .15 + .85 * sky[i]; things.surf[i * 4 + 1] = sun[i]; const [x, y, z] = things.pos.slice(i * 3, i * 3 + 3), w = warm(x, z) * smooth(1.6, .2, y - .2); if (w > .05 && things.col[i * 3 + 2] > .4) { const c = mixed([things.col[i * 3], things.col[i * 3 + 1], things.col[i * 3 + 2]], linear('#ffb866'), w * .6); things.col[i * 3] = c[0]; things.col[i * 3 + 1] = c[1]; things.col[i * 3 + 2] = c[2] } }
}
const prints = []
{ const r = random(5), walk = (x, z, a, n, bend) => { for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; prints.push([x - Math.sin(a) * .13 * s, z + Math.cos(a) * .13 * s, a]); x += Math.cos(a) * .36; z += Math.sin(a) * .36; a += bend + (r() - .5) * .14 } }; walk(-6.72, -1.7, 1.5, 15, -.02); walk(-6.5, -1.3, .5, 4, .1); walk(5.1, -3.1, 1.2, 4, .1); walk(6.2, 4.6, -1.7, 9, .02); walk(7.2, -.2, 2.4, 4, .1) }
{
  const W = fast ? 1024 : 2048, HH = Math.round(W * field[3] / field[2]), w = W >> 1, h = HH >> 1, points = [], normals = []
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = field[0] + (i + .5) / w * field[2], z = field[1] + (j + .5) / h * field[3]; points.push(x, land(x, z) + .012 + .065 * smooth(-.07, .02, outside(x, z)), z); normals.push(0, 1, 0) }
  const { sun, sky } = await bake(new Mesh().add(things).add(floor), points, normals, o), out = new Uint8Array(W * HH * 3)
  const soft = (a) => { const b = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const X = Math.min(Math.max(i + x, 0), w - 1), Y = Math.min(Math.max(j + y, 0), h - 1), k = (2 - Math.abs(x)) * (2 - Math.abs(y)); s += a[Y * w + X] * k; n += k } b[j * w + i] = s / n } return b }, S = soft(sun), K = soft(sky)
  const at = (a, u, v) => { const x = Math.min(Math.max(u * w - .5, 0), w - 1.001), y = Math.min(Math.max(v * h - .5, 0), h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - g) + (a[(j + 1) * w + i] * (1 - f) + a[(j + 1) * w + i + 1] * f) * g }
  for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) {
    const u = (i + .5) / W, v = (j + .5) / HH, x = field[0] + u * field[2], z = field[1] + v * field[3], k = (j * W + i) * 3, off = outside(x, z); let pale = 0, dark = 0
    if (off < .02) {
      const e = ridge(x, z), cx = Math.floor(x + 4), cz = Math.floor(z + 4), a = ((cx * 7 + cz * 13) % 5 - 2) * .22 + ((cx + cz) & 1 ? 1.35 : .2)
      // Strokes of the broom left thin lines of frost. Each square was swept in its own direction.
      const q = x * Math.cos(a) + z * Math.sin(a), stroke = noise(q * 24 + cx * 9, (x * Math.sin(a) - z * Math.cos(a)) * 1.6, 7) * .6 + noise(q * 52, (x * Math.sin(a) - z * Math.cos(a)) * 2.2, 3) * .5
      pale = .3 * smooth(.35, .9, stroke) + .12 * smooth(.03, .5, e); const corner = Math.hypot(Math.abs(((x % 1) + 1) % 1 - .5), Math.abs(((z % 1) + 1) % 1 - .5)); pale = Math.max(pale, .26 * smooth(.56, .68, corner + .08 * noise(x * 9, z * 9, 2)))
      pale = Math.max(pale, .4 * smooth(.74, .9, noise(x * 27, z * 27, 5)))
      dark = .3 * smooth(.3, .7, fbm(x * 2.3, z * 2.3, 9, 3)) * (1 - e)
    } else {
      pale = .5 * smooth(.74, .9, noise(x * 30, z * 30, 8)); dark = .1 * smooth(.1, .5, fbm(x * 1.2, z * 1.2, 3, 4))
      for (const [px, pz, a] of prints) { const dx = x - px, dz = z - pz; if (Math.abs(dx) > .3 || Math.abs(dz) > .3) continue; const q = dx * Math.cos(a) + dz * Math.sin(a), r = -dx * Math.sin(a) + dz * Math.cos(a), f = Math.min(Math.hypot((q - .06) / .12, r / .08), Math.hypot((q + .115) / .07, r / .065)); dark = Math.max(dark, .6 * smooth(1.15, .75, f) * (.7 + .3 * Math.sin(q * 90))); if (f > 1.02) pale = Math.max(pale, .5 * smooth(1.35, 1.1, f)) }
    }
    out[k] = Math.round(at(S, u, v) * 255); out[k + 1] = Math.round(at(K, u, v) * 255); out[k + 2] = Math.round(Math.min(Math.max(.5 + pale * .5 - dark * .5 * (1 - pale), 0), 1) * 255)
  }
  webp(fileURLToPath(new URL('../public/textures/reversi.webp', import.meta.url)), out, W, HH, ['-q', '84', '-sharp_yuv', '-m', '6'])
}
console.log(count, 'snow', floor.triangles)
save(fileURLToPath(new URL('../public/models/reversi.bin', import.meta.url)), [floor, things])
