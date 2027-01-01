/**
 * The training ground for ludo: one clear path of clay on quiet grass. Each seat has its home, first place, lane and goal in one solid colour.
 * Nothing else on the lawn has a colour or stands on it.
 * Writes public/models/ludo.bin (1: grass and path, 2: scenery, 3: floor in kit colours, 4: things in kit colours) and
 * public/textures/ludo.webp (red: sun, green: sky, blue: paint above the middle, dirt below it).
 * In 3 and 4 red says what it is (see kit), green whose corner (each 60 apart), blue how bright. Run: node art/ludo.mjs [fast]
 */
import { fileURLToPath } from 'node:url'
import { DEEP, goalAt, lane, LUDO, onWay, SAFE, SIDE, yard } from '../src/scene/grounds/ludo/layout.ts'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { webp } from './lib/image.mjs'
import { fbm, smooth } from './lib/noise.mjs'
import { clay, dim, linear, Mesh, mixed, noise, random, TAU, tube } from './lib/things.mjs'

const { key, field, grass: LOW, wide } = LUDO, fast = process.argv.includes('fast'), rand = random(8), ground = new Mesh(), things = new Mesh(), shirts = new Mesh(), cloth = new Mesh(), veil = new Mesh(), count = {}
const note = (n) => { count[n] = [ground, things, shirts, cloth].reduce((a, m) => a + m.triangles, 0) }
/** Which colour of whose kit: 0 the main one, 1 the main one on the first place, 4 the clay of the path. */
const kit = (c, what, k = 1, gloss = .4) => ({ c: [(what * 60 / 255) ** 2, (c * 60 / 255) ** 2, (k * .5) ** 2], gloss })

/* ---------- How far a place is from the path ---------- */
const track = Array.from({ length: 52 * 14 }, (_, i) => { const p = onWay(i / 14); return [p.x, p.z, p.dx, p.dz] })
/** Distance on the screen, and the place along the path. */
function toPath(x, z) { let best = 99, at = 0; for (let i = 0; i < track.length; i += 7) { const d = Math.hypot(x - track[i][0], (z - track[i][1]) / DEEP); if (d < best) { best = d; at = i } } const from = at; for (let i = from - 7; i <= from + 7; i++) { const t = track[(i + track.length) % track.length], d = Math.hypot(x - t[0], (z - t[1]) / DEEP); if (d < best) { best = d; at = i } } return [best, at / 14] }

/* ---------- Grass: mown in bands, a little higher between the cuts ---------- */
const DARK = linear('#29441f'), PALE = linear('#324d27'), BARE = linear('#364d2f'), slope = (x, z) => x * .82 + z * .57
const band = (x, z) => smooth(-.16, .16, Math.sin(slope(x, z) * TAU / 2.9 + noise(x * .6, z * .6, 4) * .25))
const turf = (x, z) => LOW + .035 * (fbm(x * .7, z * .7, 7, 2)) + .012 * band(x, z) + .012 * noise(x * 5, z * 5, 9)
{
  const nx = 84, nz = 52, id = new Map()
  const point = (i, j) => { const k = j * 999 + i; if (!id.has(k)) { const x = field[0] + i / nx * field[2], z = field[1] + j / nz * field[3], n = fbm(x * .5, z * .5, 1, 3), [d] = toPath(x, z), worn = smooth(.95, .5, d) * (.35 + .5 * smooth(-.2, .3, fbm(x * 1.6, z * 1.6, 3, 2))), c = mixed(dim(mixed(DARK, PALE, band(x, z)), 1 + n * .12), BARE, worn * .35); const e = .08, h = turf(x, z), nor = [-(turf(x + e, z) - h) / e, 1, -(turf(x, z + e) - h) / e], l = Math.hypot(...nor); id.set(k, ground.point([x, h, z], nor.map((v) => v / l), { c, gloss: .1 }, [x * .7, z * .7])) } return id.get(k) }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1); ground.idx.push(a, c, b, a, d, c) }
}
note('grass')
/* ---------- The path: a slab of sand for each place, two tones in turn ---------- */
const SAND = [linear('#77583e'), linear('#6d4f36')]
const slab = (out, at, cu, cv, look, tip = 0, flip = false) => out.skin(cu, cv, (u, v) => { const a = Math.min(Math.max(u, 0), 1), b = Math.min(Math.max(v, 0), 1), e = Math.min(a, 1 - a, b, 1 - b), [x, z] = at(a, b); return [x, -.075 * (1 - smooth(-.015, .07, e)) ** 2 + .01 * noise(x * 3, z * 3, 5) + tip * (a - .5), z] }, { flip, seams: out === shirts, us: cuts(cu), vs: cuts(cv), look: (u, v, p) => { const e = Math.min(u, 1 - u, v, 1 - v); return { ...look(p, e), sky: e < .01 ? .3 : e < .04 ? .7 : 1 } }, uv: (_u, _v, p) => [p[0] * 1.1, p[2] * 1.1] })
const cuts = (n) => [0, .025, .07, ...Array.from({ length: n - 5 }, (_, i) => .07 + (i + 1) / (n - 4) * .86), .93, .975, 1]
/** A rounded slab around a middle. */
const mat = (x, z, w, d, soft = .16) => (u, v) => { const a = (u - .5) * 2, b = (v - .5) * 2, k = 1 - soft * .5 * (a * a) * (b * b); return [x + a * w * k, z + b * d * k] }
for (let i = 0; i < 52; i++) {
  const tone = SAND[i % 2], k = 1 + (rand() - .5) * .03, r = rand()
  slab(ground, (u, v) => { const p = onWay(i - .5 + .012 + u * .976), w = (v - .5) * 2 * (wide + .02 * noise(u * 2 + i, v * 2, 3)); return [p.x + p.dz * w, p.z - p.dx * w * DEEP * (.866 + .134 * Math.abs(p.dx))] }, 7, 7, (p, e) => ({ c: dim(tone, k * (e < .03 ? .6 : 1) * (1 + .05 * fbm(p[0] * 2, p[2] * 2, r * 9, 2))), gloss: .1 }), (rand() - .5) * .012, true)
}
note('path')
/* ---------- Lanes, goals, first places and homes: one solid colour for each seat ---------- */
/** A flat round thing: a line of [radius, height] from the edge to the middle. */
const plate = (out, x, z, sides, line, look) => out.skin(sides, line.length - 1, (u, v) => { const a = u * TAU, t = Math.min(Math.max(v, 0), 1) * (line.length - 1), i = Math.min(Math.floor(t), line.length - 2), f = t - i, r = line[i][0] + (line[i + 1][0] - line[i][0]) * f; return [x + Math.cos(a) * r, line[i][1] + (line[i + 1][1] - line[i][1]) * f, z + Math.sin(a) * r * 1.06] }, { look: (_u, v) => look(v) })
/** A dish for a waiting runner, in the clay of the path. */
const dish = (x, z, y, c, s) => plate(shirts, x, z, 28, [[.47 * s, y + .01], [.455 * s, y + .036], [.42 * s, y + .03], [.2 * s, y + .028], [0, y + .028]], (v) => ({ ...kit(c, 4, v < .3 ? .8 : 1, .1), sky: v < .1 ? .5 : 1 }))
for (let c = 0; c < 4; c++) {
  for (let k = 0; k < 5; k++) { const [x, z] = lane(c, k); slab(shirts, mat(x, z, .45, .455 * DEEP), 6, 6, (_p, e) => kit(c, 0, e < .04 ? .62 : 1, .3)) }
  const [gx, gz] = goalAt(c), way = c < 2 ? -1 : 1
  slab(shirts, mat(gx, gz, .7, .92, .12), 7, 7, (_p, e) => kit(c, 0, e < .03 ? .62 : 1, .3))
  // The goal behind it: a frame in the same colour, without a net.
  const W = .74, H = .6, z0 = gz + way * .98, y0 = LOW
  cloth.add(tube([[gx - W, y0, z0], [gx - W, y0 + H - .07, z0], [gx - W + .07, y0 + H, z0], [gx + W - .07, y0 + H, z0], [gx + W, y0 + H - .07, z0], [gx + W, y0, z0]], .055, 8, kit(c, 0, .9, .5)))
  // The first place of a seat: the whole place on the path, with an arrow that says where to run.
  const from = shirts.pos.length
  slab(shirts, (u, v) => { const p = onWay(c * 13 - .5 + .012 + u * .976), w = (v - .5) * 2 * wide; return [p.x + p.dz * w, p.z - p.dx * w * DEEP * (.866 + .134 * Math.abs(p.dx))] }, 8, 7, (_p, q) => kit(c, 1, q < .04 ? .62 : 1, .3), 0, true); for (let i = from; i < shirts.pos.length; i += 3) shirts.pos[i + 1] += .014
  // The home: a low slab with four dishes.
  const s = c % 2 ? SIDE : 1, spots = [0, 1, 2, 3].map((n) => yard(c, n)), x0 = Math.min(...spots.map((p) => p[0])) - .6 * s, x1 = Math.max(...spots.map((p) => p[0])) + .6 * s, z0h = Math.min(...spots.map((p) => p[1])) - .64 * s, z1h = Math.max(...spots.map((p) => p[1])) + .64 * s, top = LOW + LUDO.bench, start = shirts.pos.length
  slab(shirts, mat((x0 + x1) / 2, (z0h + z1h) / 2, (x1 - x0) / 2, (z1h - z0h) / 2, .08), 9, 9, (_p, q) => kit(c, 0, q < .03 ? .62 : 1, .3)); for (let i = start; i < shirts.pos.length; i += 3) shirts.pos[i + 1] += top
  for (const [x, z] of spots) dish(x, z, top - .002, c, s)
}
note('kits')
/* ---------- The mat for the die, and a low ring around each safe place ---------- */
plate(ground, 0, 0, 40, [[.8, LOW - .02], [.74, .02], [.7, LUDO.mat], [.4, LUDO.mat], [0, LUDO.mat]], (v) => ({ c: linear(v < .3 ? '#382a1e' : '#52402f'), gloss: .1 }))
for (const s of SAFE) { if (s % 13 === 0) continue; const p = onWay(s), N = 30, r = .4; things.add(tube(Array.from({ length: N + 1 }, (_, i) => { const a = i / N * TAU; return [p.x + Math.cos(a) * r, .016, p.z + Math.sin(a) * r * 1.08] }), .034, 7, clay('#3d362b', .35), false)) }
note('things')

/* ---------- Made by hand ---------- */
for (const m of [things, cloth]) for (let i = 0; i < m.pos.length; i += 3) { const [x, y, z] = [m.pos[i], m.pos[i + 1], m.pos[i + 2]]; if (y < .06) continue; m.pos[i] += noise(x * 1.3, z * 1.3, y * 2 + 1) * .012; m.pos[i + 2] += noise(x * 1.3, z * 1.3, y * 2 + 30) * .012 }

/* ---------- Light ---------- */
// Towels and flags go away when nobody plays a seat, so the wood below them must not keep their shadow.
const all = new Mesh().add(things).add(ground).add(shirts).add(cloth), o = { key, wide: .022, suns: fast ? 12 : 32, skies: fast ? 20 : 64, far: 3 }, lit = new Mesh().add(all).add(veil), bare = new Mesh().add(things).add(ground).add(shirts).add(veil)
for (const m of [things, cloth]) { const { sun, sky } = await bake(m === things ? bare : lit, m.pos, m.nor, { ...o, lift: .012 }); for (let i = 0; i < m.points; i++) { m.surf[i * 4] = (m.surf[i * 4] ?? 1) * (.12 + .88 * sky[i]); m.surf[i * 4 + 1] = sun[i] } }
{
  const W = fast ? 1024 : 2048, H = Math.round(W * field[3] / field[2]), w = W >> 1, h = H >> 1, points = [], normals = [], occluder = new Mesh().add(things).add(veil)
  const near = new Float32Array(w * h), along = new Float32Array(w * h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = field[0] + (i + .5) / w * field[2], z = field[1] + (j + .5) / h * field[3], [d, s] = toPath(x, z); near[j * w + i] = d; along[j * w + i] = s; points.push(x, d < wide ? .02 : Math.max(turf(x, z), LOW) + .03, z); normals.push(0, 1, 0) }
  const { sun, sky } = await bake(occluder, points, normals, o), out = new Uint8Array(W * H * 3)
  const soft = (a) => { const b = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const k = (2 - Math.abs(x)) * (2 - Math.abs(y)); s += a[Math.min(Math.max(j + y, 0), h - 1) * w + Math.min(Math.max(i + x, 0), w - 1)] * k; n += k } b[j * w + i] = s / n } return b }, S = soft(sun), K = soft(sky)
  const at = (a, u, v) => { const x = Math.min(Math.max(u * w - .5, 0), w - 1.001), y = Math.min(Math.max(v * h - .5, 0), h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - g) + (a[(j + 1) * w + i] * (1 - f) + a[(j + 1) * w + i + 1] * f) * g }
  const line = (d, thick) => smooth(thick + .014, thick - .014, d)
  // Arrows on the path, away from first and safe places.
  const arrows = [3, 16, 29, 42].map((s) => onWay(s)), starts = [0, 13, 26, 39].map((s) => onWay(s))
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + .5) / W, v = (j + .5) / H, x = field[0] + u * field[2], z = field[1] + v * field[3], d = at(near, u, v) + noise(x * 3, z * 3, 2) * .008, on = d < wide, k = (j * W + i) * 3; let paint = 0, dirt = 0
    if (on) {
      paint = 0
      for (const a of [...arrows, ...starts]) { const ex = x - a.x, ez = z - a.z; if (Math.abs(ex) > .4 || Math.abs(ez) > .4) continue; const f = ex * a.dx + ez * a.dz, q = Math.abs(ex * a.dz - ez * a.dx); paint = Math.max(paint, line(Math.abs(f + q * .9 - .12), .045) * (q < .22 ? 1 : 0)) }
      paint *= .8; dirt = 0
    } else {
      // Chalk of an old pitch under the training course: a half-way line and the circle around the die.
      paint = 0; if (Math.abs(x) > 6.9) paint = Math.max(paint, .4 * line(Math.abs(Math.abs(x) - 8.6), .04), .4 * line(Math.abs(Math.abs(z) - 5.9), .04))
      paint *= smooth(-.35, .05, fbm(x * 1.3, z * 1.3, 4, 3) + .1); dirt = 0
    }
    out[k] = Math.round(at(S, u, v) * 255); out[k + 1] = Math.round(at(K, u, v) * 255); out[k + 2] = Math.round(Math.min(Math.max(.5 + paint * .5 - dirt * .5 * (1 - paint), 0), 1) * 255)
  }
  webp(fileURLToPath(new URL('../public/textures/ludo.webp', import.meta.url)), out, W, H, ['-q', '84', '-sharp_yuv', '-m', '6'])
}
let before = 0; for (const [n, t] of Object.entries(count)) { console.log(' ', n, t - before); before = t }
save(fileURLToPath(new URL('../public/models/ludo.bin', import.meta.url)), [ground, things, shirts, cloth])
