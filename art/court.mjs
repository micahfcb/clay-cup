/**
 * The street court for checkers: board, floor, low wall, wire fence and a little street life, with baked light.
 * Writes public/models/court.bin (1: board and floor, 2: scenery) and public/textures/court.webp (red: sun, green: sky,
 * blue: paint above the middle, dirt below it). The board lies at y 0, the floor at y FLOOR. Run: node art/court.mjs [fast]
 */
import { fileURLToPath } from 'node:url'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { webp } from './lib/image.mjs'
import { fbm, smooth } from './lib/noise.mjs'
import { add, ball, bench, bike, block, brass, cat, clay, cone, crate, dim, flower, linear, Mesh, mixed, noise, random, sneaker, soccerBall, steel, TAU, tube, turned, weeds, wood } from './lib/things.mjs'
import { COURT } from '../src/scene/grounds/checkers/layout.ts'

const { floor: FLOOR, half: HALF, key, field } = COURT, fast = process.argv.includes('fast'), rand = random(21)
const count = {}, note = (n, m) => { count[n] = (count[n] ?? 0) + m.triangles; return m }
/** Only for the shade: the woven wire, thicker, so that its pattern still reads across the court. */
const ground = new Mesh(), things = new Mesh(), veil = new Mesh()

/* ---------- The board: 64 slabs in a frame with a brass edge ---------- */
const DARK = linear('#55525b'), PALE = linear('#c9b492')
for (let i = 0; i < 64; i++) {
  const col = i % 8, row = i >> 3, x = col - 4, z = row - 4, dark = (col + row) % 2 === 1, tone = 1 + (rand() - .5) * .16, warm = (rand() - .5) * .05, c0 = dark ? DARK : PALE, c = [c0[0] * tone * (1 + warm), c0[1] * tone, c0[2] * tone * (1 - warm)]
  const tip = [(rand() - .5) * .012, (rand() - .5) * .012], up = (rand() - .5) * .008, steps = [0, .02, .055, .35, .65, .945, .98, 1]
  ground.skin(7, 7, (u, v) => {
    const a = Math.min(Math.max(u, 0), 1), b = Math.min(Math.max(v, 0), 1), e = Math.min(a, 1 - a, b, 1 - b), drop = .045 * (1 - smooth(-.012, .05, e)) ** 2
    const g = .012, wob = .009, px = x + g + (1 - 2 * g) * a + noise(z * 3 + b * 3, x * 5 + (a > .5 ? 9 : 0)) * wob * Math.abs(a * 2 - 1), pz = z + g + (1 - 2 * g) * b + noise(x * 3 + a * 3, z * 5 + (b > .5 ? 9 : 4)) * wob * Math.abs(b * 2 - 1)
    return [px, up + (a - .5) * tip[0] + (b - .5) * tip[1] - drop, pz]
  }, { us: steps, vs: steps, look: (u, v) => { const e = Math.min(u, 1 - u, v, 1 - v); return { c: dim(c, e < .03 ? .7 : 1), gloss: dark ? .22 : .3, sky: e < .01 ? .25 : e < .03 ? .6 : 1 } }, uv: (_u, _v, p) => [p[0] * 1 + (dark ? .37 : 0), p[2]] })
}
const RIM = linear('#4a464d')
for (let s = 0; s < 4; s++) {
  const long = 8 + (HALF - 4) * 2, w = HALF - 4, b = block(long, .2, w - .012, .03, { c: RIM, gloss: .2 }, [12, 1, 1], false, { light: true, skip: ['-y', '-z'] }), a = s * TAU / 4, at = 4 + w / 2
  ground.place(b, [Math.sin(a) * at, -.1, Math.cos(a) * at], a)
  const edge = block(long + .1, .25, .05, .016, brass('#c8913a'), [10, 1, 1], false, { light: true, skip: ['-y', '-z'] }); things.place(edge, [Math.sin(a) * (HALF + .03), -.1, Math.cos(a) * (HALF + .03)], a)
  const cx = Math.sin(a + TAU / 8) * (HALF + .01) * Math.SQRT2, cz = Math.cos(a + TAU / 8) * (HALF + .01) * Math.SQRT2
  things.place(block(.3, .27, .3, .04, brass('#d9a13e')), [cx - Math.sign(cx) * .09, -.098, cz - Math.sign(cz) * .09]); things.place(ball(.035, 5, brass('#f0c060'), .6), [cx - Math.sign(cx) * .09, .037, cz - Math.sign(cz) * .09])
}
/* Dark bed below the slabs, seen in the gaps. */
ground.place(block(8.02, .02, 8.02, .005, { c: dim(RIM, .35), sky: .3 }, [1, 1, 1], false, { light: true, skip: ['-y'] }), [0, -.055, 0])

note('board', ground)
/* ---------- The floor of the court ---------- */
{
  const A = linear('#8d7b6e'), B = linear('#75695f'), C = linear('#a08a76'), nx = 66, nz = 47, id = new Map()
  const point = (i, j) => { const k = j * 99 + i; if (!id.has(k)) { const x = field[0] + i / nx * field[2], z = field[1] + j / nz * field[3], n = fbm(x * .5, z * .5, 1, 3), n2 = fbm(x * 1.7, z * 1.7, 5, 2), c = mixed(mixed(A, B, smooth(-.3, .35, n)), C, smooth(.05, .5, n2) * .6), out = x < -6.2 - .03 * z || x > 6.05 || z < -4.7, y = FLOOR + fbm(x * .8, z * .8, 7, 2) * .02; id.set(k, ground.point([x, y, z], [0, 1, 0], { c: out ? mixed(dim(c, .5), linear('#59606c'), .45) : c, gloss: .18 }, [x * .46 + .3, z * .46])) } return id.get(k) }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = field[0] + (i + .5) / nx * field[2], z = field[1] + (j + .5) / nz * field[3]; if (Math.max(Math.abs(x), Math.abs(z)) < HALF - .25) continue; const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1); ground.idx.push(a, c, b, a, d, c) }
}

note('board and floor', ground)
/* ---------- Low wall: bricks with a light cap. It runs along the back and comes forward on the right ---------- */
const wallLine = [[-4.9, -4.78], [4.7, -4.78], [5.98, -2.9], [6.12, 6.6]], bricks = ['#b4573b', '#c2684a', '#a64d36', '#bb7350', '#9c4a3a']
function wall(a, b, tall, w = .52) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), yaw = -Math.atan2(dz, dx), rows = 3, h = (tall - .1) / rows, at = (s, y, out = 0) => [a[0] + dx / L * s - dz / L * out, FLOOR + y, a[1] + dz / L * s + dx / L * out]
  for (let r = 0; r < rows; r++) { for (let s = (r % 2) * -w / 2; s < L - .02; s += w) { const s0 = Math.max(s, 0), s1 = Math.min(s + w, L); if (s1 - s0 < .08) continue; const c = linear(bricks[Math.floor(rand() * 5)]), paint = r < 2 && noise(s * .6 + a[0], r, 3) > .05; things.place(block(s1 - s0 - .022, h - .02, .3, .03, { c: paint ? mixed(c, linear('#3f8f8a'), .78) : dim(c, .85 + rand() * .3), gloss: .3 }, [1, 1, 1], false, { light: true, skip: ['-y', '+y', '-z'] }), at((s0 + s1) / 2, h * (r + .5), (rand() - .5) * .014), yaw) } }
  things.place(block(L, tall - .12, .25, .01, clay('#8a7562', .2), [8, 1, 1], false, { light: true, skip: ['-y', '-z'] }), at(L / 2, (tall - .12) / 2), yaw)
  for (let s = 0; s < L - .05; s += .93) { const w = Math.min(.93, L - s); things.place(block(w - .02, .11, .42, .035, { c: dim(linear('#d8c6a5'), .9 + rand() * .15), gloss: .3 }, [2, 1, 1], false, { light: true, skip: ['-y'] }), at(s + w / 2, tall - .05 + (rand() - .5) * .01), yaw + (rand() - .5) * .012) }
}
for (let i = 0; i < 3; i++) wall(wallLine[i], wallLine[i + 1], COURT.wall, i === 2 ? 1.04 : .52)

note('edge and wall', things)
/* ---------- Wire fence on the left: posts, rails, woven wire, a brass cap on each post ---------- */
const TALL = COURT.fence, fenceLine = [[-6.5, 7.4], [-6.1, -1.5], [-4.75, -4.85]], green = clay('#2f6b5d', .55), wire = steel('#8f989c')
for (let i = 0; i < 2; i++) {
  const a = fenceLine[i], b = fenceLine[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (s, y) => [a[0] + (b[0] - a[0]) * s / L, FLOOR + y, a[1] + (b[1] - a[1]) * s / L], posts = Math.round(L / 2.2)
  for (let p = i; p <= posts; p++) { const s = p / posts * L; things.add(tube([at(s, 0), at(s, TALL * .5), at(s, TALL)], .075, 8, green)); things.place(ball(.085, 6, brass()), at(s, TALL + .05)); things.place(turned([[0, 0], [.15, 0], [.15, .05], [.08, .09], [.065, .1]], 10, green), at(s, 0)) }
  for (const y of [.14, TALL * .52, TALL - .08]) things.add(tube(Array.from({ length: 7 }, (_, k) => add(at(k / 6 * L, y), [0, noise(k * .9, y + i) * .03, 0])), .045, 6, green))
  const step = .5, H = TALL - .24
  for (const way of [-1, 1]) for (let s = -H; s < L; s += step) {
    const points = []; for (let k = 0; k <= 6; k++) { const y = k / 6 * H, x = way > 0 ? s + y : s + H - y; if (x >= 0 && x <= L) points.push(add(at(x, y + .15), [(noise(x * 2, y * 2, way + 3)) * .02, 0, noise(x * 2, y * 2, way + 8) * .02])) }
    if (points.length > 1) { things.add(tube(points, .017, 3, wire, false)); veil.add(tube(points, .034, 3, wire, false)) }
  }
}

note('edge, wall, fence', things)
/* ---------- Street life: only at the edges, nothing in the lower corners ---------- */
const put = (m, x, z, yaw = 0, scale = 1, y = 0, pitch = 0, roll = 0) => { note(`${Math.round(m.triangles / 100) * 100} at ${x.toFixed(1)}`, m); things.place(m, [x, FLOOR + y, z], yaw, scale, pitch, roll) }
put(bench(COURT.bench.long, COURT.bench.tall, COURT.bench.deep), COURT.bench.x, COURT.bench.z)
put(soccerBall(.3, clay('#f0e8d6', .5), clay('#2b2b33', .5), 3), -5.22, 1.15, .4, 1, .3, .5)
put(crate(['#3c8f6a', '#b5502d', '#3c8f6a', '#d79b32', null, '#3c8f6a']), -5.35, -2.3, .5)
put(cone(), -4.98, -3.6, .2); put(cone(), -5.55, 2.2, 1); put(cone(), 4.85, 3.5, 2)
put(bike('#2f8f96'), 5.02, -3.42, -.98, 1, 0, 0, 0)
put(cat(), 6.06, -1.5, 2.5, .85, COURT.wall + .01)
/* Shoes that hang on the fence by their laces. */
{ const x = -5.3, z = -3.45, y = 2.05; for (const s of [-1, 1]) { things.place(sneaker('#d8432f'), [x + .12 + s * .11, y - .55 - (s > 0 ? .12 : 0), z + .12 + s * .16], 1.2 + s * .3, 1.15, 1.1, .2); things.add(tube([[x, y + .15, z], [x + .08 + s * .05, y, z + .06 + s * .08], [x + .12 + s * .11, y - .28, z + .12 + s * .16]], .012, 4, clay('#f1e9d8'), false)) } }
/* A brass drain and a chalk box. */
{ const d = new Mesh(); d.place(turned([[0, 0], [.36, 0], [.37, .012], [.34, .022], [.3, .012], [0, .012]], 28, brass('#a8824a')), [0, 0, 0]); for (let i = -3; i <= 3; i++) d.place(block(.035, .016, Math.sqrt(.09 - (i * .08) ** 2) * 1.9, .006, { c: linear('#2a2624'), gloss: .1 }, [1, 1, 1], false, { light: true }), [i * .08, .012, 0]); put(d, -5.3, 3.6, .3) }
for (const [x, z, n, h] of [[-4.5, -4.75, 7, .32], [-5.5, -2.9, 8, .4], [-6.1, -.3, 9, .42], [-6.25, 2.3, 7, .36], [-6.35, 4.6, 9, .45], [4.5, -4.5, 7, .3], [5.75, -2.2, 8, .3], [5.9, 2.9, 8, .32], [-1.9, -4.55, 5, .18], [2.2, -4.55, 6, .2], [-7.6, 1.5, 9, .6], [-7.9, -3, 9, .6], [-7.3, 5, 9, .5]]) { put(weeds(rand, n, h), x, z); if (rand() < .6) put(flower(rand, ['#f4efe2', '#e7b6c8', '#f0d24a'][Math.floor(rand() * 3)]), x + .14, z + .1) }
/* Beyond the fence and the wall, for wide screens. */
put(turned([[0, 0], [.34, 0], [.38, .3], [.42, .56], [.44, .6], [.38, .62], [.34, .54], [0, .5]], 18, clay('#b8613f'), .02), 7.7, -1.4); put(weeds(rand, 16, .8), 7.7, -1.4, 0, 1, .48)
put(crate([null, '#b5502d', '#3c8f6a', null, '#d79b32', null]), 7.8, 1.5, -.3); put(soccerBall(.3, clay('#e9a13a'), clay('#8c2f3a'), 2), -7.9, .2, .4, 1, .3)
{ const x = -7.35, z = -1.2; things.add(tube([[x, FLOOR, z], [x, 3, z], [x, 6.5, z]], .1, 8, green)); put(turned([[0, 0], [.26, 0], [.24, .12], [.14, .2], [.12, .5], [0, .5]], 12, green), x, z) }

/* ---------- Made by hand: nothing is quite straight ---------- */
for (let i = 0; i < things.pos.length; i += 3) { const [x, y, z] = [things.pos[i], things.pos[i + 1], things.pos[i + 2]], near = Math.max(Math.abs(x), Math.abs(z)) < HALF + .3 ? .25 : 1; things.pos[i] += noise(x * 1.3, z * 1.3, y * 2 + 1) * .022 * near; things.pos[i + 2] += noise(x * 1.3, z * 1.3, y * 2 + 30) * .022 * near; if (y > FLOOR + .05) things.pos[i + 1] += noise(x * 1.5, z * 1.5, 60) * .014 * near }

/* ---------- Light ---------- */
const all = new Mesh().add(things).add(ground), o = { key, wide: .014, suns: fast ? 12 : 32, skies: fast ? 20 : 64, far: 4 }
{
  const { sun, sky } = await bake(all, things.pos, things.nor, { ...o, lift: .012 })
  for (let i = 0; i < things.points; i++) { things.surf[i * 4] *= .12 + .88 * sky[i]; things.surf[i * 4 + 1] = sun[i] }
}
{
  // Light at a quarter of the points, paint at all of them.
  const W = fast ? 1024 : 2048, H = Math.round(W * field[3] / field[2]), w = W >> 1, h = H >> 1, points = [], normals = [], occluder = new Mesh().add(things).add(veil), onBoard = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < HALF
  // The board throws shade on the floor beside it.
  occluder.place(block(HALF * 2, .2, HALF * 2, .01, { c: [0, 0, 0] }), [0, -.115, 0])
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = field[0] + (i + .5) / w * field[2], z = field[1] + (j + .5) / h * field[3]; points.push(x, onBoard(x, z) ? .008 : FLOOR + .03, z); normals.push(0, 1, 0) }
  const { sun, sky } = await bake(occluder, points, normals, o), out = new Uint8Array(W * H * 3)
  const soft = (a, i, j) => { let s = 0, n = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const X = Math.min(Math.max(i + x, 0), w - 1), Y = Math.min(Math.max(j + y, 0), h - 1), k = (2 - Math.abs(x)) * (2 - Math.abs(y)); s += a[Y * w + X] * k; n += k } return s / n }
  const sunS = new Float32Array(w * h), skyS = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { sunS[j * w + i] = soft(sun, i, j); skyS[j * w + i] = soft(sky, i, j) }
  const at = (a, u, v) => { const x = Math.min(Math.max(u * w - .5, 0), w - 1.001), y = Math.min(Math.max(v * h - .5, 0), h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - g) + (a[(j + 1) * w + i] * (1 - f) + a[(j + 1) * w + i + 1] * f) * g }
  const cracks = crackLines(), line = (d, wide) => smooth(wide + .012, wide - .012, d)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + .5) / W, v = (j + .5) / H, x = field[0] + u * field[2], z = field[1] + v * field[3], on = onBoard(x, z), k = (j * W + i) * 3
    const wob = noise(x * 2.5, z * 2.5, 2) * .014, r = Math.hypot(x, z) + wob, m = Math.max(Math.abs(x), Math.abs(z)) + wob
    let paint = 0, dirt = 0
    if (on) {
      paint = Math.max(line(Math.abs(m - (4 + HALF) / 2), .05), .8 * line(Math.abs(r - 1.5), .034), .8 * line(r, .08), m < 4 ? .8 * line(Math.abs(z + wob), .03) : 0)
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) paint = Math.max(paint, .7 * line(Math.abs(Math.hypot(x - sx * 4, z - sz * 4) + wob - .5), .03) * (m < 4 ? 1 : 0))
    } else {
      paint = Math.max(line(Math.abs(Math.abs(x) + wob - 5.85), .05) * (x < 0 || z > -2 ? 1 : 0), line(Math.abs(z - .1 + wob), .045) * (Math.abs(x) > 4.6 && Math.abs(x) < 5.85 ? 1 : 0), line(Math.abs(Math.hypot(x + 5.85, z - .1) + wob - .8), .04) * (x > -5.85 ? 1 : 0))
    }
    if (!on && (x < -6.45 || x > 6.35)) { const sx = Math.abs(((x * .9 + Math.floor(z * .62) * .5) % 1 + 1) % 1 - .5), sz = Math.abs(((z * .62) % 1 + 1) % 1 - .5); dirt = .8 * Math.max(smooth(.47, .49, sx), smooth(.48, .492, sz)); paint = 0 }
    // Feet have rubbed the paint away in patches, and grains show through.
    paint *= smooth(-.28, .12, fbm(x * 1.6, z * 1.6, 4, 3) + .1) * smooth(-.75, -.1, noise(x * 23, z * 23, 6) + noise(x * 9, z * 9, 3) * .5 + (on && m > 4 ? .5 : .15))
    dirt = Math.max(dirt, .34 * smooth(.12, .5, fbm(x * .9 + 5, z * .9, 11, 4)), .25 * smooth(.3, .6, noise(x * 14, z * 14, 21)))
    for (const c of cracks) if (x > c.box[0] && x < c.box[2] && z > c.box[1] && z < c.box[3]) { let d = 9; for (let s = 0; s + 1 < c.p.length; s++) { const [ax, az] = c.p[s], [bx, bz] = c.p[s + 1], ex = bx - ax, ez = bz - az, t = Math.min(Math.max(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0), 1); d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t) - c.wide * (1 - (s + t) / c.p.length)) } if (d < .03) { const k = smooth(.012, -.006, d); dirt = Math.max(dirt, k * (on ? .55 : .9)); paint *= 1 - k } }
    out[k] = Math.round(at(sunS, u, v) * 255); out[k + 1] = Math.round(at(skyS, u, v) * 255); out[k + 2] = Math.round(Math.min(Math.max(.5 + paint * .5 - dirt * .5 * (1 - paint), 0), 1) * 255)
  }
  webp(fileURLToPath(new URL('../public/textures/court.webp', import.meta.url)), out, W, H, ['-q', '86', '-sharp_yuv', '-m', '6'])
}
function crackLines() {
  const r = random(77), out = []
  const grow = (x, z, a, n, wide, deep) => { const p = [[x, z]]; for (let i = 0; i < n; i++) { a += (r() - .5) * 1.1; x += Math.cos(a) * .16; z += Math.sin(a) * .16; p.push([x, z]); if (deep && r() < .16) grow(x, z, a + (r() < .5 ? 1 : -1) * (.6 + r() * .5), Math.floor(n * .5), wide * .7, deep - 1) } const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); out.push({ p, wide, box: [Math.min(...xs) - .1, Math.min(...zs) - .1, Math.max(...xs) + .1, Math.max(...zs) + .1] }) }
  for (const [x, z, a, n, w] of [[-4.45, 1.9, 2.9, 12, .02], [-5.9, 3.5, -1, 14, .018], [4.5, 2.9, .3, 13, .02], [5, -1, -1.4, 12, .016], [-4.5, -3, 3.4, 9, .016], [7, 4, 2, 14, .02], [-7.5, 3, 1, 16, .02], [3, 4.5, .4, 10, .016], [-3.9, 3.2, -.6, 6, .01], [3.9, -2.2, 2.7, 5, .009], [.3, -3.9, 1.3, 5, .009]]) grow(x, z, a, n, w, 2)
  return out
}
for (const [n, m] of Object.entries(count)) console.log(' ', n, m)
save(fileURLToPath(new URL('../public/models/court.bin', import.meta.url)), [ground, things])
