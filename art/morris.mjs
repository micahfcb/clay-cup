/**
 * The rooftop court for nine men's morris: a quiet floor with clear lines and points, a low brick wall, and a tray on each side for who waits.
 * Nothing else stands on the roof, so that only the players catch the eye.
 * Writes public/models/morris.bin (1: court, 2: roof, 3: trays, with edges in kit colours) and
 * public/textures/morris.webp (red: sun, green: sky, blue: paint above the middle, dirt below it).
 * In 3 red says what it is (0: the main colour, 4: the clay of the court), green which side (0 left, 1 right), 60 apart, and blue how bright. Run: node art/morris.mjs [fast]
 */
import { fileURLToPath } from 'node:url'
import { point, ROOF } from '../src/scene/grounds/morris/layout.ts'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { webp } from './lib/image.mjs'
import { fbm, smooth } from './lib/noise.mjs'
import { block, clay, dim, linear, Mesh, noise, random, TAU, wood } from './lib/things.mjs'

const { key, field, half, step, deck, deckZ, deckD } = ROOF, fast = process.argv.includes('fast'), rand = random(33), court = new Mesh(), roof = new Mesh(), cloth = new Mesh(), count = {}
const note = (n) => { count[n] = [court, roof, cloth].reduce((a, m) => a + m.triangles, 0) }
const kit = (side, what, k = 1, gloss = .2) => ({ c: [(what * 60 / 255) ** 2, (side * 60 / 255) ** 2, (k * .5) ** 2], gloss })
const put = (m, x, y, z, yaw = 0, s = 1, pitch = 0, roll = 0) => roof.place(m, [x, y, z], yaw, s, pitch, roll)

/* ---------- The court ---------- */
const edge = (u) => { const a = ((u % 1) + 1) % 1 * 4, i = Math.floor(a), t = (a - i) * 2 - 1, r = .5, k = (v) => Math.sign(v) * Math.min(Math.abs(v), 1); let p = [[t, -1], [1, t], [-t, 1], [-1, -t]][i].map(k); const c = Math.hypot(Math.max(Math.abs(p[0]) - (1 - r / half), 0), Math.max(Math.abs(p[1]) - (1 - r / half), 0)) * half; if (c > r) { const q = p.map((v) => Math.sign(v) * (1 - r / half)), d = p.map((v, j) => v - q[j]), l = Math.hypot(...d) * half; p = q.map((v, j) => v + d[j] * r / l) } return p.map((v) => v * half) }
const FLOOR = linear('#695342')
court.skin(96, 14, (u, v) => { const [x, z] = edge(u); return [x * v, -.03 + .01 * noise(x * v * 1.4, z * v * 1.4, 3), z * v] }, { flip: true, look: (_u, _v, p) => { return { c: dim(FLOOR, 1 + .07 * fbm(p[0] * .7, p[2] * .7, 5, 3)), gloss: .1 } }, uv: (_u, _v, p) => [p[0] * 1.1, p[2] * 1.1] })
// A pad on every point: a cream ring around a darker middle.
const pad = (x, z) => { const line = [[.37, -.045], [.36, -.006], [.34, .002], [.27, .002], [.255, -.008], [.14, -.004], [0, -.004]], nv = line.length - 1; roof.skin(fast ? 24 : 30, nv, (u, v) => { const t = Math.min(Math.max(v, 0), 1) * nv, i = Math.min(Math.floor(t), nv - 1), f = t - i, q = (line[i][0] + (line[i + 1][0] - line[i][0]) * f) * (1 + .012 * Math.sin(u * TAU * 3 + x * 5)); return [x + Math.cos(u * TAU) * q, line[i][1] + (line[i + 1][1] - line[i][1]) * f, z + Math.sin(u * TAU) * q] }, { seams: true, look: (_u, v) => (v * nv < 4 ? { c: linear('#c9bda4'), gloss: .1 } : { c: linear('#42352c'), gloss: .1 }) }) }
for (let i = 0; i < 24; i++) pad(...point(i))
note('court')
/* ---------- Roof: a low wall of bricks with a coping ---------- */
const BRICK = ['#724736', '#784d3b', '#6d4332', '#744a38'], W = .2, H = .17
const wall = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / .46), yaw = -Math.atan2(z1 - z0, x1 - x0); for (let r = 0; r < 1; r++) for (let i = 0; i < n; i++) { const t = (i + .5) / n; put(block(l / n - .02, .2, W, .03, clay(BRICK[Math.floor(rand() * 4)], .3), [1, 1, 1], false, { light: true, skip: ['-y'] }), x0 + (x1 - x0) * t, -.03 + r * .2, z0 + (z1 - z0) * t, yaw + (rand() - .5) * .03) } for (let i = 0, k = Math.round(l / 1.1); i < k; i++) { const t = (i + .5) / k; put(block(l / k - .015, .08, W + .1, .03, clay('#6c5645', .1), [3, 1, 1], false, { light: true, skip: ['-y'] }), x0 + (x1 - x0) * t, H - .05 + .04, z0 + (z1 - z0) * t, yaw) } }
const E = half + .1, gate = [deckZ - .95, deckZ + .95]
wall(-E, -E, E, -E); wall(-E, E, E, E); for (const s of [-1, 1]) { wall(s * E, -E, s * E, gate[0]); wall(s * E, gate[1], s * E, E) }
for (const x of [-E, E]) for (const z of [-E, E]) { put(block(.4, .42, .4, .06, clay('#714635', .2), [1, 1, 1], false, { light: true, skip: ['-y'] }), x, .06, z); put(block(.48, .09, .48, .035, clay('#6c5645', .1), [1, 1, 1], false, { light: true }), x, .3, z) }
// The roof around: one plain dark felt.
const FELT = linear('#243442'); roof.skin(40, 30, (u, v) => { const x = -13 + u * 26, z = -9 + v * 18; return [x, -.12 + .012 * noise(x, z, 4), z] }, { look: (_u, _v, p) => ({ c: dim(FELT, 1 + .06 * fbm(p[0] * .4, p[2] * .4, 9, 2)), gloss: .05 }), uv: (_u, _v, p) => [p[0] * 60, p[2] * 60] })
/* ---------- Decks beside the court ---------- */
for (const s of [-1, 1]) {
  const [a, b] = deck, n = 11, d = deckD * 2 / n
  for (let i = 0; i < n; i++) put(block(b - a, .07, d - .03, .018, wood(['#684731', '#63412c', '#6d4a35'][i % 3], 0, i + s), [4, 1, 1], false, { light: true, skip: ['-y'] }), s * (a + b) / 2, -.055 + .006 * (rand() - .5), deckZ - deckD + (i + .5) * d, (rand() - .5) * .01)
  put(block(a - half + .1, .08, gate[1] - gate[0], .02, { c: FLOOR, gloss: .1 }, [1, 1, 4], false, { light: true, skip: ['-y'] }), s * (a + half) / 2, -.062, deckZ)
  // The tray for who waits: the clay of the court with an edge in the main colour.
  const w = b - a - .22, l = deckD * 2 - .2, side = s < 0 ? 0 : 1
  cloth.skin(0, 0, (u, v) => { const x = s * (a + .1 + u * w), z = deckZ + (v - .5) * l; return [x, -.008 + .006 * noise(x * 3, z * 3, 8) - .02 * (u <= 0 || u >= 1 || v <= 0 || v >= 1 ? 1 : 0), z] }, { flip: s < 0, seams: true, us: [0, .04, .09, .14, .32, .5, .68, .86, .91, .96, 1], vs: [0, .012, .035, .055, ...Array.from({ length: 15 }, (_, i) => .1 + i * .057), .945, .965, .988, 1], look: (u, v) => { const e = Math.min(u * w, (1 - u) * w, v * l, (1 - v) * l); return kit(side, e < .15 ? 0 : 4, 1, .1) } })
}
note('roof')

/* ---------- Light ---------- */
const all = new Mesh().add(roof).add(court).add(cloth), o = { key, wide: .035, suns: fast ? 12 : 32, skies: fast ? 20 : 64, far: 3.5 }
for (const m of [roof, cloth]) { const { sun, sky } = await bake(all, m.pos, m.nor, { ...o, lift: .012 }); for (let i = 0; i < m.points; i++) { m.surf[i * 4] = (m.surf[i * 4] ?? 1) * (.12 + .88 * sky[i]); m.surf[i * 4 + 1] = sun[i] } }
{
  const WIDE = fast ? 1024 : 1792, T = Math.round(WIDE * field[3] / field[2]), w = WIDE >> 1, h = T >> 1, points = [], normals = []
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { points.push(field[0] + (i + .5) / w * field[2], .02, field[1] + (j + .5) / h * field[3]); normals.push(0, 1, 0) }
  const { sun, sky } = await bake(new Mesh().add(roof).add(cloth), points, normals, o), out = new Uint8Array(WIDE * T * 3)
  const at = (a, u, v) => { const x = Math.min(Math.max(u * w - .5, 0), w - 1.001), y = Math.min(Math.max(v * h - .5, 0), h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - g) + (a[(j + 1) * w + i] * (1 - f) + a[(j + 1) * w + i + 1] * f) * g }
  const line = (d, t) => smooth(t + .014, t - .014, Math.abs(d)), R = [3, 2, 1].map((k) => k * step)
  for (let j = 0; j < T; j++) for (let i = 0; i < WIDE; i++) {
    const u = (i + .5) / WIDE, v = (j + .5) / T, x = field[0] + u * field[2], z = field[1] + v * field[3], k = (j * WIDE + i) * 3, wob = noise(x * 2, z * 2, 2) * .012, X = Math.abs(x), Z = Math.abs(z), m = Math.max(X, Z) + wob
    let s = 0; for (const r of R) s = Math.max(s, line(m - r, .05))
    if ((X < .08 + wob || Z < .08 + wob) && m > R[2] && m < R[0]) s = Math.max(s, line(Math.min(X, Z) + wob, .05))
    s *= .95
    const dirt = 0
    out[k] = Math.round(at(sun, u, v) * 255); out[k + 1] = Math.round(at(sky, u, v) * 255); out[k + 2] = Math.round(Math.min(Math.max(.5 + s * .5 - dirt * .5 * (1 - s), 0), 1) * 255)
  }
  webp(fileURLToPath(new URL('../public/textures/morris.webp', import.meta.url)), out, WIDE, T, ['-q', '84', '-sharp_yuv', '-m', '6'])
}
let before = 0; for (const [n, t] of Object.entries(count)) { console.log(' ', n, t - before); before = t }
save(fileURLToPath(new URL('../public/models/morris.bin', import.meta.url)), [court, roof, cloth])
