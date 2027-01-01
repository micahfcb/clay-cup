/**
 * The chess stadium: a mowed pitch whose 64 squares are the stripes, goals, benches, and low stands with a crowd, with baked light.
 * Writes public/models/chess/stadium.bin (1: floor, 2: scenery) and public/textures/chess/stadium.webp (red: sun, green: sky,
 * blue: lines above the middle, wear below it). The pitch lies at y 0. Run: node art/chess/stadium.mjs [fast]
 */
import { fileURLToPath } from 'node:url'
import { STADIUM } from '../../src/scene/grounds/chess/layout.ts'
import { bake } from '../lib/bake.mjs'
import { save } from '../lib/file.mjs'
import { webp } from '../lib/image.mjs'
import { fbm, smooth } from '../lib/noise.mjs'
import { add, ball, block, brass, clay, cone, crate, dim, linear, Mesh, mixed, noise, random, RELIEF, soccerBall, steel, TAU, tube, turned, wood } from '../lib/things.mjs'

const { half: HALF, floor: FLOOR, key, field, bench: BENCH } = STADIUM, fast = process.argv.includes('fast'), rand = random(8), count = {}, note = (n, m) => { count[n] = (count[n] ?? 0) + m.triangles; return m }
const ground = new Mesh(), things = new Mesh(), veil = new Mesh(), pick = (a) => a[Math.floor(rand() * a.length)]

/* ---------- The pitch: 64 mowed squares. Light ones are combed away from the camera, dark ones across ---------- */
const PALE = linear('#829a4b'), DEEP = linear('#2f6138')
for (let i = 0; i < 64; i++) {
  const col = i % 8, row = i >> 3, x = col - 4, z = row - 4, dark = (col + row) % 2 === 1, tone = 1 + (rand() - .5) * .12, c = dim(dark ? DEEP : PALE, tone), tip = [(rand() - .5) * .01, (rand() - .5) * .01], up = (dark ? -.006 : .004) + (rand() - .5) * .006, steps = [0, .03, .075, .5, .925, .97, 1]
  ground.skin(6, 6, (u, v) => {
    const a = Math.min(Math.max(u, 0), 1), b = Math.min(Math.max(v, 0), 1), e = Math.min(a, 1 - a, b, 1 - b), drop = .034 * (1 - smooth(-.01, .07, e)) ** 2, wob = .01
    return [x + a + noise(z * 3 + b * 4, x * 5 + (a > .5 ? 9 : 0)) * wob * Math.abs(a * 2 - 1), up + (a - .5) * tip[0] + (b - .5) * tip[1] - drop, z + b + noise(x * 3 + a * 4, z * 5 + (b > .5 ? 9 : 4)) * wob * Math.abs(b * 2 - 1)]
  }, { us: steps, vs: steps, look: (u, v) => { const e = Math.min(u, 1 - u, v, 1 - v); return { c: dim(c, e < .02 ? .62 : e < .05 ? .9 : 1), gloss: .22, sky: e < .01 ? .4 : 1 } }, uv: (_u, _v, p) => (dark ? [p[2] + .31, p[0]] : [p[0], p[2]]) })
}
/* The edge of the pitch: one more strip of short grass that carries the white touch line. */
{ const w = HALF - 4; for (let s = 0; s < 4; s++) { const a = s * TAU / 4, b = block(8 + w * 2, .2, w, .035, { c: linear('#447340'), gloss: .2 }, [14, 1, 1], s % 2 === 1, { light: true, skip: ['-y', '-z'] }); ground.place(b, [Math.sin(a) * (4 + w / 2), -.104, Math.cos(a) * (4 + w / 2)], a) } }
note('pitch', ground)

/* ---------- Floor around it: grass, then a clay track ---------- */
const TRACK = [5.72, 5.86], BACK = -4.5
{
  const A = linear('#4d7a3e'), B = linear('#3d6a39'), T = linear('#96553f'), T2 = linear('#844834'), nx = 48, nz = 20, id = new Map()
  const point = (i, j) => { const k = j * 99 + i; if (!id.has(k)) { const x = field[0] + i / nx * field[2], z = field[1] + j / nz * field[3], n = fbm(x * .6, z * .6, 1, 3); id.set(k, ground.point([x, FLOOR + fbm(x * .8, z * .8, 7, 2) * .015, z], [0, 1, 0], { c: Math.abs(x) > TRACK[0] - .05 ? mixed(T, T2, smooth(-.3, .3, n)) : mixed(A, B, smooth(-.3, .3, n)), gloss: .2 }, Math.abs(x) > TRACK[0] - .05 ? [z * .3, x * .3] : [x * RELIEF, z * RELIEF])) } return id.get(k) }
  // The track gets its own points, so that grass and track meet in a clean edge.
  const xs = Array.from({ length: nx }, (_, i) => field[0] + (i + .5) / nx * field[2])
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const z = field[1] + (j + .5) / nz * field[3]; if (Math.max(Math.abs(xs[i]), Math.abs(z)) < HALF - .4 || Math.abs(xs[i]) > TRACK[1] + .5) continue; const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1); ground.idx.push(a, c, b, a, d, c) }
}
for (const s of [-1, 1]) things.add(tube(Array.from({ length: 15 }, (_, i) => [s * TRACK[0] + noise(i, s) * .012, FLOOR + .012, field[1] + i / 14 * field[3]]), .035, 6, clay('#efe4cd', .4), false))
note('pitch and floor', ground)

const put = (name, m, x, y, z, yaw = 0, scale = 1, pitch = 0, roll = 0) => { note(name, m); things.place(m, [x, y, z], yaw, scale, pitch, roll) }
/* ---------- Goals: on the left and on the right, white posts and a string net ---------- */
function goal() {
  const m = new Mesh(), w = .98, h = .74, d = .5, post = { c: linear('#f3ecdc'), gloss: .65 }, net = { c: linear('#dcd6c6'), gloss: .2 }
  m.add(tube([[-w, 0, 0], [-w, h * .5, 0], [-w, h, 0]], .045, 8, post)); m.add(tube([[w, 0, 0], [w, h * .5, 0], [w, h, 0]], .045, 8, post)); m.add(tube([[-w, h, 0], [0, h, 0], [w, h, 0]], .045, 8, post))
  const back = (u, v) => { const k = Math.min(v / .42, 1), y = v < .42 ? h : h * (1 - (v - .42) / .58), sag = .05 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI); return [(u * 2 - 1) * w, y - sag * (v < .42 ? 1 : .2), -d * (k * .55 + (v > .42 ? (v - .42) / .58 * .45 : 0)) - sag * .8] }
  for (let i = 0; i <= 12; i++) m.add(tube([0, .2, .42, .6, .8, 1].map((v) => back(i / 12, v)), .009, 3, net, false))
  for (let j = 1; j <= 8; j++) m.add(tube([0, .25, .5, .75, 1].map((u) => back(u, j / 8)), .009, 3, net, false))
  for (const s of [0, 1]) for (let j = 1; j < 5; j++) { const y = h * (1 - j / 5), z = back(s, .42 + .58 * j / 5)[2]; m.add(tube([[(s * 2 - 1) * w, y, 0], [(s * 2 - 1) * w, y, z]], .008, 3, net, false)) }
  for (const s of [-1, 1]) m.add(tube([[s * w, .02, 0], [s * w, .02, -d]], .022, 5, post)); m.add(tube([[-w, .02, -d], [w, .02, -d]], .022, 5, post))
  return m
}
put('goals', goal(), -4.74, FLOOR, 0, TAU / 4); put('goals', goal(), 4.78, FLOOR, 2.98, -TAU / 4 + .07)
/* ---------- Corner flags ---------- */
for (const [i, [x, z]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
  const m = new Mesh(); m.add(tube([[0, 0, 0], [0, .4, 0], [0, .78, 0]], .02, 6, clay('#f3ecdc', .6))); m.place(ball(.034, 5, brass()), [0, .81, 0])
  for (const flip of [false, true]) m.skin(5, 2, (u, v) => [u * .3, .76 - .24 * v * (1 - u * .55) - u * .07, Math.sin(u * 5) * .035 * u + (flip ? -.004 : .004)], { look: () => clay('#e2592b', .3), flip })
  put('flags', m, x * (HALF + .04), -.01, z * (HALF + .04), .25 + i * .1)
}
/* ---------- Benches for captured pieces: three soft steps under a small roof line, one for each seat ---------- */
for (const [s, mid] of BENCH.z.entries()) {
  const m = new Mesh(), { long, tall, deep } = BENCH, plank = deep / 3
  for (let i = 0; i < 3; i++) { m.place(block(plank - .035, .07, long, .022, wood(['#8a5c38', '#7b5130', '#90633c'][i], 2, i + s), [1, 1, 6], true, { light: true, skip: ['-y'] }), [(i - 1) * plank, tall - .035, (i - 1) * .015 * (s || -1)]) }
  for (let i = 0; i < m.uv.length; i += 2) { m.uv[i] *= .1; m.uv[i + 1] *= 1.6 }
  for (const z of [-long / 2 + .25, long / 2 - .25]) { m.place(block(deep - .04, .07, .1, .015, clay('#3d6f73'), [1, 1, 1], false, { light: true }), [0, tall - .1, z]); for (const x of [-deep / 2 + .1, deep / 2 - .1]) m.place(block(.1, tall - .1, .1, .02, clay('#3d6f73'), [1, 1, 1], false, { light: true, skip: ['-y'] }), [x, (tall - .1) / 2, z]) }
  // A rolled towel rail at the back keeps the balls in, with brass ends.
  m.add(tube([[deep / 2 + .02, tall + .1, -long / 2], [deep / 2 + .035, tall + .12, 0], [deep / 2 + .02, tall + .1, long / 2]], .035, 6, clay('#3d6f73'))); for (const z of [-long / 2, long / 2]) m.place(ball(.05, 5, brass()), [deep / 2 + .02, tall + .1, z])
  for (const z of [-long / 2 + .25, long / 2 - .25]) m.add(tube([[deep / 2 + .0, tall - .1, z], [deep / 2 + .03, tall + .1, z]], .026, 5, clay('#3d6f73')))
  put('benches', m, BENCH.x, FLOOR, mid)
}
/* ---------- Stands: low steps in warm clay, a front wall with plain pennants, people from a few simple lumps ---------- */
const COAT = ['#96504a', '#57708c', '#b3924f', '#75618a', '#b07a66', '#4f8272', '#bba888', '#8c5060', '#4a608a', '#a86f3f'].map((c) => mixed(linear(c), linear('#7c6c70'), .28)), FACE = ['#c98a5e', '#8f5a3a', '#e0a680', '#6f4430', '#b97b52'].map((c) => mixed(linear(c), linear('#8a7a78'), .2)), TOP = ['#2f2728', '#5a3c2b', '#77553a', '#3a3030', '#8f6f48'].map((c) => mixed(linear(c), linear('#6a5f62'), .3))
function fan() {
  const coat = pick(COAT), face = pick(FACE), hair = pick(TOP), m = new Mesh(), n = 5, tall = .9 + rand() * .25, cheer = rand() < .2, turn = rand() * TAU
  const ring = (r, y, up) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU + turn; return m.point([Math.cos(a) * r, y * tall, Math.sin(a) * r * .8], [Math.cos(a) * .9, up, Math.sin(a) * .9], { c: coat, gloss: .3 }, [a * .05, y * .46]) })
  const rows = [ring(.12, .0, .2), ring(.15, .15, .35), ring(.06, .25, .85)]
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < n; k++) { const q = (k + 1) % n; m.idx.push(rows[i][k], rows[i + 1][k], rows[i + 1][q], rows[i][k], rows[i + 1][q], rows[i][q]) }
  // A head of two colours: hair above and behind, a face toward the pitch.
  m.place(ball(.096, 3, (p) => ({ c: p[1] > .03 || p[2] < -.02 ? hair : face, gloss: .35 })), [0, .32 * tall, 0])
  if (cheer) for (const s of [-1, 1]) m.add(tube([[s * .12, .2 * tall, 0], [s * .19, .44 * tall, .01]], .036, 3, { c: mixed(coat, face, .4), gloss: .3 }, false))
  return m
}
const STEP = { deep: .52, high: .25 }, CREAM = linear('#b9a488'), ROSE = linear('#9c7a68')
/** Steps along a line from a to b. The people look toward the pitch, to the right of the way from a to b. */
function stand(a, b, rows, from, gaps = []) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), t = [dx / L, dz / L], out = [t[1], -t[0]], yaw = Math.atan2(-out[0], -out[1]), at = (s, o, y) => [a[0] + t[0] * s + out[0] * o, FLOOR + y, a[1] + t[1] * s + out[1] * o], cuts = Math.round(L / 2)
  things.place(note('steps', block(L, from, .2, .035, (p) => ({ c: mixed(linear('#5d7f86'), linear('#6f8f90'), smooth(-.4, .4, noise(p[0] * 2, 3))), gloss: .3 }), [cuts, 1, 1], false, { light: true, skip: ['-y', '-z'] })), at(L / 2, .1, from / 2), yaw)
  things.place(note('steps', block(L, .07, .28, .03, clay('#a8957a', .3), [cuts, 1, 1], false, { light: true, skip: ['-y'] })), at(L / 2, .1, from + .02), yaw)
  // Pennants in plain shapes on the front wall.
  for (let s = .5; s < L - .3; s += 1.02) { const c = pick(['#c9a24a', '#b3573f', '#d8ccb0']); things.place(note('steps', block(.52, from * .52, .03, .02, { c: mixed(linear(c), ROSE, .2), gloss: .25 }, [1, 1, 1], false, { light: true, skip: ['-y', '-z'] })), at(s, -.012, from * .48), yaw) }
  for (let r = 0; r < rows; r++) {
    const y = from - .05 + r * STEP.high, o = .2 + r * STEP.deep
    things.place(note('steps', block(L, .2, STEP.deep + .03, .03, { c: dim(r % 2 ? CREAM : mixed(CREAM, ROSE, .5), .92), gloss: .25 }, [cuts, 1, 1], false, { light: true, skip: ['-y', '-z'] })), at(L / 2, o + STEP.deep / 2, y - .1), yaw)
    things.place(note('steps', block(L, .06, .2, .025, { c: linear(r % 2 ? '#7d6a63' : '#8a5f50'), gloss: .25 }, [cuts, 1, 1], false, { light: true, skip: ['-y', '-z'] })), at(L / 2, o + .2, y + .07), yaw)
    for (let s = .2 + rand() * .12; s < L - .1; s += .345 + rand() * .09) { if (gaps.some((g) => Math.abs(s - g) < .3) || rand() < .1) continue; things.place(note('crowd', fan()), at(s, o + .2 + (rand() - .5) * .05, y + .09), yaw + Math.PI + (rand() - .5) * .7, .92 + rand() * .16) }
  }
  for (const g of gaps) for (let r = 0; r < rows * 2; r++) things.place(note('steps', block(.36, .13, .25, .02, clay('#9c8a74', .25), [1, 1, 1], false, { light: true, skip: ['-y', '-z'] })), at(g, .22 + (r + .5) * STEP.deep / 2, from - .06 + (r + .5) * STEP.high / 2), yaw)
}
stand([TRACK[1], -5.5], [TRACK[1], 5.1], 6, .3, [2.9, 7.7])
stand([-TRACK[1], 5.1], [-TRACK[1], -5.5], 6, .3, [2.9, 7.7])
stand([-5.7, BACK], [5.7, BACK], 2, .2, [])
/* What lies behind the stands, for very wide screens. */
for (const s of [-1, 1]) things.place(note('steps', block(5, .1, 16, .02, clay('#4d5570', .2), [2, 1, 4], false, { light: true, skip: ['-y'] })), [s * 11.3, .9, -1]); things.place(note('steps', block(28, .1, 5, .02, clay('#4d5570', .2), [6, 1, 2], false, { light: true, skip: ['-y'] })), [0, .3, -8.2])
/* ---------- Light towers stand outside the picture. Only their shade falls on the pitch. Balls, water and cones lie beside it ---------- */
for (const x of [-7.6, -6.9]) veil.add(tube([[x, 0, -3.1], [x, 3, -3.1]], .07, 5, { c: [0, 0, 0] })); veil.place(block(.12, .9, 1.5, .02, { c: [0, 0, 0] }), [-7.25, 3.3, -3.1])
put('balls', soccerBall(.14, clay('#f0e8d6', .5), clay('#2b2b33', .5), 2), -4.9, FLOOR + .14, 1.6, .4, 1, .3, .5); put('balls', soccerBall(.14, clay('#f0e8d6', .5), clay('#2b2b33', .5), 2), -5.3, FLOOR + .14, 1.95, 1.4, 1, .8, .2)
put('balls', crate(['#4f8f9a', '#d79b32', '#4f8f9a', '#4f8f9a', null, '#d79b32']), -5.2, FLOOR, -1.75, .35)
for (const [x, z] of [[-4.9, -2.85], [-5.3, -3.3], [-4.9, -3.75]]) put('cones', cone(.44), x, FLOOR, z, rand() * 3, .85)

/* ---------- Made by hand ---------- */
for (let i = 0; i < things.pos.length; i += 3) { const [x, y, z] = [things.pos[i], things.pos[i + 1], things.pos[i + 2]], near = Math.max(Math.abs(x), Math.abs(z)) < HALF + .3 ? .25 : 1; things.pos[i] += noise(x * 1.3, z * 1.3, y * 2 + 1) * .028 * near; things.pos[i + 2] += noise(x * 1.3, z * 1.3, y * 2 + 30) * .028 * near; if (y > FLOOR + .05) things.pos[i + 1] += noise(x * 1.2, z * 1.2, 60) * .03 * near }

/* ---------- Light. A roof outside the picture throws the long blue shade on the left ---------- */
veil.place(block(.3, .5, 14, .01, { c: [0, 0, 0] }), [-9.4, 2.9, 0])
const all = new Mesh().add(things).add(ground).add(veil), o = { key, wide: .03, suns: fast ? 12 : 32, skies: fast ? 20 : 64, far: 4 }
{ const { sun, sky } = await bake(all, things.pos, things.nor, { ...o, lift: .014 }); for (let i = 0; i < things.points; i++) { things.surf[i * 4] *= .12 + .88 * sky[i]; things.surf[i * 4 + 1] = sun[i] } }
{
  const W = fast ? 1024 : 2048, H = Math.round(W * field[3] / field[2] / 4) * 4, w = W >> 1, h = H >> 1, points = [], normals = [], shade = new Mesh().add(things).add(veil), onPitch = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < HALF
  shade.place(block(HALF * 2, .2, HALF * 2, .01, { c: [0, 0, 0] }), [0, -.115, 0])
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = field[0] + (i + .5) / w * field[2], z = field[1] + (j + .5) / h * field[3]; points.push(x, onPitch(x, z) ? .008 : FLOOR + .03, z); normals.push(0, 1, 0) }
  const { sun, sky } = await bake(shade, points, normals, o), out = new Uint8Array(W * H * 3)
  const soft = (a) => { const q = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const k = (2 - Math.abs(x)) * (2 - Math.abs(y)); s += a[Math.min(Math.max(j + y, 0), h - 1) * w + Math.min(Math.max(i + x, 0), w - 1)] * k; n += k } q[j * w + i] = s / n } return q }, S = soft(sun), K = soft(sky)
  const at = (a, u, v) => { const x = Math.min(Math.max(u * w - .5, 0), w - 1.001), y = Math.min(Math.max(v * h - .5, 0), h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - g) + (a[(j + 1) * w + i] * (1 - f) + a[(j + 1) * w + i + 1] * f) * g }, line = (d, wide) => smooth(wide + .012, wide - .012, d)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + .5) / W, v = (j + .5) / H, x = field[0] + u * field[2], z = field[1] + v * field[3], k = (j * W + i) * 3, wob = noise(x * 2.5, z * 2.5, 2) * .01, m = Math.max(Math.abs(x), Math.abs(z)) + wob, ax = Math.abs(x) + wob, az = Math.abs(z) + wob
    let paint = 0, dirt = 0
    if (m < HALF) {
      // The lines of a pitch that lies across the board. They stay thin, so that the squares win.
      paint = Math.max(line(Math.abs(m - 4.12), .045), .55 * line(Math.abs(Math.hypot(x, z) + wob - 1.1), .022), .55 * line(Math.hypot(x, z), .06), m < 4.1 ? .55 * line(Math.abs(x + wob), .02) : 0, ax > 2.99 && ax < 4.1 ? .55 * line(Math.abs(az - 2), .022) : 0, az < 2.01 && ax < 4.1 ? .55 * line(Math.abs(ax - 3), .022) : 0)
      dirt = .22 * smooth(.2, .55, fbm(x * .9 + 5, z * .9, 11, 4))
    } else dirt = .3 * smooth(.12, .5, fbm(x * .9 + 5, z * .9, 11, 4))
    paint *= smooth(-.5, .0, fbm(x * 1.6, z * 1.6, 4, 3) + .1) * smooth(-.95, -.2, noise(x * 23, z * 23, 6) + noise(x * 9, z * 9, 3) * .5 + (m > 4 ? .5 : .15))
    out[k] = Math.round(at(S, u, v) * 255); out[k + 1] = Math.round(at(K, u, v) * 255); out[k + 2] = Math.round(Math.min(Math.max(.5 + paint * .5 - dirt * .5 * (1 - paint), 0), 1) * 255)
  }
  webp(fileURLToPath(new URL('../../public/textures/chess/stadium.webp', import.meta.url)), out, W, H, ['-q', '86', '-sharp_yuv', '-m', '6'])
}
for (const [n, m] of Object.entries(count)) console.log(' ', n, m)
save(fileURLToPath(new URL('../../public/models/chess/stadium.bin', import.meta.url)), [ground, things])
