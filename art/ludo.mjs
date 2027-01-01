/**
 * The training ground for ludo on a fresh morning: a winding path of sand on mown grass, benches, small goals, cones and hoops.
 * Writes public/models/ludo.bin (1: grass and path, 2: scenery, 3: floor in kit colours, 4: things in kit colours) and
 * public/textures/ludo.webp (red: sun, green: sky, blue: paint above the middle, dirt below it).
 * In 3 and 4 red says which colour of the kit, green whose corner (each 60 apart), blue how bright. Run: node art/ludo.mjs [fast]
 */
import { fileURLToPath } from 'node:url'
import { DEEP, goalAt, lane, LUDO, onWay, SAFE, yard } from '../src/scene/grounds/ludo/layout.ts'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { webp } from './lib/image.mjs'
import { fbm, smooth } from './lib/noise.mjs'
import { add, ball, block, clay, cone, crate, dim, egg, flower, limb, linear, melt, Mesh, mixed, noise, random, skin, soccerBall, steel, TAU, tube, turned, weeds, wood } from './lib/things.mjs'

const { key, field, grass: LOW, wide } = LUDO, fast = process.argv.includes('fast'), rand = random(8), ground = new Mesh(), things = new Mesh(), shirts = new Mesh(), cloth = new Mesh(), veil = new Mesh(), count = {}
const note = (n) => { count[n] = [ground, things, shirts, cloth].reduce((a, m) => a + m.triangles, 0) }
/** Which colour of whose kit: 0 a, 1 b, 2 trim, 3 mark. */
const kit = (c, what, k = 1, gloss = .4) => ({ c: [(what * 60 / 255) ** 2, (c * 60 / 255) ** 2, (k * .5) ** 2], gloss })

/* ---------- How far a place is from the path ---------- */
const track = Array.from({ length: 52 * 14 }, (_, i) => { const p = onWay(i / 14); return [p.x, p.z, p.dx, p.dz] })
/** Distance on the screen, and the place along the path. */
function toPath(x, z) { let best = 99, at = 0; for (let i = 0; i < track.length; i += 7) { const d = Math.hypot(x - track[i][0], (z - track[i][1]) / DEEP); if (d < best) { best = d; at = i } } const from = at; for (let i = from - 7; i <= from + 7; i++) { const t = track[(i + track.length) % track.length], d = Math.hypot(x - t[0], (z - t[1]) / DEEP); if (d < best) { best = d; at = i } } return [best, at / 14] }

/* ---------- Grass: mown in bands, a little higher between the cuts ---------- */
const DARK = linear('#40702f'), PALE = linear('#5a8a3a'), BARE = linear('#8d7a4c'), slope = (x, z) => x * .82 + z * .57
const band = (x, z) => smooth(-.16, .16, Math.sin(slope(x, z) * TAU / 2.9 + noise(x * .6, z * .6, 4) * .25))
const turf = (x, z) => LOW + .035 * (fbm(x * .7, z * .7, 7, 2)) + .012 * band(x, z) + .012 * noise(x * 5, z * 5, 9)
{
  const nx = 84, nz = 52, id = new Map()
  const point = (i, j) => { const k = j * 999 + i; if (!id.has(k)) { const x = field[0] + i / nx * field[2], z = field[1] + j / nz * field[3], n = fbm(x * .5, z * .5, 1, 3), [d] = toPath(x, z), worn = smooth(.95, .5, d) * (.35 + .5 * smooth(-.2, .3, fbm(x * 1.6, z * 1.6, 3, 2))), c = mixed(dim(mixed(DARK, PALE, band(x, z)), 1 + n * .35), BARE, worn * .55); const e = .08, h = turf(x, z), nor = [-(turf(x + e, z) - h) / e, 1, -(turf(x, z + e) - h) / e], l = Math.hypot(...nor); id.set(k, ground.point([x, h, z], nor.map((v) => v / l), { c, gloss: .3 }, [x * .7, z * .7])) } return id.get(k) }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1); ground.idx.push(a, c, b, a, d, c) }
}
note('grass')
/* ---------- The path: a slab of sand for each place, two tones in turn ---------- */
const SAND = [linear('#c69c66'), linear('#a1713f')]
const slab = (out, at, cu, cv, look, tip = 0, flip = false) => out.skin(cu, cv, (u, v) => { const a = Math.min(Math.max(u, 0), 1), b = Math.min(Math.max(v, 0), 1), e = Math.min(a, 1 - a, b, 1 - b), [x, z] = at(a, b); return [x, -.075 * (1 - smooth(-.015, .07, e)) ** 2 + .01 * noise(x * 3, z * 3, 5) + tip * (a - .5), z] }, { flip, seams: out === shirts, us: cuts(cu), vs: cuts(cv), look: (u, v, p) => { const e = Math.min(u, 1 - u, v, 1 - v); return { ...look(p, e), sky: e < .01 ? .3 : e < .04 ? .7 : 1 } }, uv: (_u, _v, p) => [p[0] * 1.1, p[2] * 1.1] })
const cuts = (n) => [0, .025, .07, ...Array.from({ length: n - 5 }, (_, i) => .07 + (i + 1) / (n - 4) * .86), .93, .975, 1]
/** A rounded slab around a middle. */
const mat = (x, z, w, d, soft = .16) => (u, v) => { const a = (u - .5) * 2, b = (v - .5) * 2, k = 1 - soft * .5 * (a * a) * (b * b); return [x + a * w * k, z + b * d * k] }
for (let i = 0; i < 52; i++) {
  const tone = SAND[i % 2], k = 1 + (rand() - .5) * .1, r = rand()
  slab(ground, (u, v) => { const p = onWay(i - .5 + .012 + u * .976), w = (v - .5) * 2 * (wide + .02 * noise(u * 2 + i, v * 2, 3)); return [p.x + p.dz * w, p.z - p.dx * w * DEEP * (.866 + .134 * Math.abs(p.dx))] }, 7, 7, (p, e) => ({ c: dim(tone, k * (e < .03 ? .7 : 1) * (1 + .12 * fbm(p[0] * 2, p[2] * 2, r * 9, 2))), gloss: .25 }), (rand() - .5) * .012, true)
}
note('path')
/* ---------- Lanes, goals and first places in kit colours ---------- */
for (let c = 0; c < 4; c++) {
  for (let k = 0; k < 5; k++) { const [x, z] = lane(c, k); slab(shirts, mat(x, z, .43, .455 * DEEP), 6, 6, (_p, e) => kit(c, e < .06 ? 3 : k % 2 ? 1 : 0, e < .03 ? .7 : 1, .3)) }
  const [gx, gz] = goalAt(c), way = c < 2 ? -1 : 1
  slab(shirts, mat(gx, gz, .64, .84, .12), 7, 7, (p, e) => kit(c, e < .055 ? 3 : 0, e < .03 ? .7 : .92, .3))
  // The goal stands behind the mat: a white frame and a net that leans back.
  const W = .7, H = .92, z0 = gz + way * .92, z1 = z0 + way * .62, white = steel('#e6e9ea'), net = { c: linear('#f2efe2'), gloss: .2 }, y0 = LOW
  things.add(tube([[gx - W, y0, z0], [gx - W, y0 + H - .06, z0], [gx - W + .06, y0 + H, z0], [gx + W - .06, y0 + H, z0], [gx + W, y0 + H - .06, z0], [gx + W, y0, z0]], .042, 7, { ...white, metal: .25, gloss: .8 }))
  for (const s of [-1, 1]) things.add(tube([[gx + s * W, y0 + H - .04, z0], [gx + s * W, y0 + H * .62, z0 + way * .36], [gx + s * W, y0 + .03, z1]], .022, 5, steel('#9aa2a6')))
  things.add(tube([[gx - W, y0 + .03, z1], [gx + W, y0 + .03, z1]], .022, 5, steel('#9aa2a6')))
  const at = (u, v) => { const t = v, sag = .05 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v), a = t < .5 ? [H - .04 - (H * .38 - .04) * t * 2, .36 * t * 2] : [H * .62 - (H * .62 - .03) * (t - .5) * 2, .36 + .26 * (t - .5) * 2]; return [gx - W + 2 * W * u, y0 + a[0] - sag, z0 + way * (a[1] - sag * .6)] }
  for (let i = 1; i < 11; i++) { const p = Array.from({ length: 6 }, (_, k) => at(i / 11, k / 5)); things.add(tube(p, .0085, 3, net, false)); veil.add(tube(p, .014, 3, net, false)) }
  for (let j = 1; j < 8; j++) { const p = Array.from({ length: 6 }, (_, k) => at(k / 5, j / 8)); things.add(tube(p, .0085, 3, net, false)); veil.add(tube(p, .014, 3, net, false)) }
  // A rolled flag in kit colours on each post.
  for (const s of [-1, 1]) { const q = [gx + s * W, y0 + H, z0]; cloth.add(tube([add(q, [0, -.02, 0]), add(q, [0, .34, 0])], .014, 4, kit(c, 3))); cloth.skin(6, 3, (u, v) => [q[0] - u * .34, q[1] + .32 - v * .2 + .02 * Math.sin(u * 5), q[2] + .035 * Math.sin(u * 6 + s)], { look: (u) => kit(c, u > .5 ? 1 : 0, 1, .15) }); cloth.skin(6, 3, (u, v) => [q[0] - u * .34, q[1] + .32 - v * .2 + .02 * Math.sin(u * 5), q[2] + .035 * Math.sin(u * 6 + s)], { look: (u) => kit(c, u > .5 ? 1 : 0, 1, .15), flip: true }) }
  // The first place of a seat: a frame on the sand, and an arrow that says where to run.
  const e = onWay((c * 13) % 52), turnIn = (q) => [e.x + e.dz * q[0] + e.dx * q[1], e.z - e.dx * q[0] + e.dz * q[1]]
  const from = shirts.pos.length; slab(shirts, (u, v) => { const a = (u - .5) * .8, b = (v - .5) * .8, k = 1 - .1 * (a * a * b * b) * 30; return turnIn([a * k, b * k]) }, 6, 6, (_p, q) => kit(c, q < .09 ? 3 : 0, q < .03 ? .7 : 1, .3)); for (let i = from; i < shirts.pos.length; i += 3) shirts.pos[i + 1] += .012
  // Towels on the bench.
  for (let n = 0; n < 4; n++) { const [x, z] = yard(c, n); cloth.place(block(.68, .035, c % 2 ? .7 : .66, .015, (p) => kit(c, Math.abs(p[0]) > .25 ? 3 : Math.abs(p[0]) < .1 ? 1 : 0, 1, .15), [10, 1, 2], false, { light: true, skip: ['-y'] }), [x, LOW + LUDO.bench + .004, z], (rand() - .5) * .08) }
}
note('kits')
/* ---------- Benches ---------- */
const put = (m, x, z, yaw = 0, scale = 1, y = 0, pitch = 0, roll = 0) => things.place(m, [x, LOW + y, z], yaw, scale, pitch, roll)
const seat4 = (long) => { const m = new Mesh(), w = .8 / 3, tall = LUDO.bench; for (let i = 0; i < 3; i++) m.place(block(w - .03, .07, long, .02, wood(['#8f5f38', '#a06d42', '#7e5230'][i], 2, i + long), [1, 1, Math.round(long * 3)], true, { light: true, skip: ['-y'] }), [(i - 1) * w, tall - .035, (i - 1) * .025]); for (let i = 0; i < m.uv.length; i += 2) { m.uv[i] *= .1; m.uv[i + 1] *= 1.6 }; for (const z of [-long / 2 + .22, long / 2 - .22]) for (const x of [-.3, .3]) m.add(tube([[x, tall - .07, z], [x * 1.12, 0, z]], .035, 5, steel('#4d555c'), false)); return m }
for (let c = 0; c < 4; c++) { if (c % 2) { const [x, z0] = yard(c, 0), [, z1] = yard(c, 3); put(seat4(Math.abs(z1 - z0) + .98), x, (z0 + z1) / 2) } else for (const r of [0, 2]) { const [x0, z] = yard(c, r), [x1] = yard(c, r + 1); put(seat4(Math.abs(x1 - x0) + .92), (x0 + x1) / 2, z, TAU / 4) } }
note('benches')
/* ---------- The mat for the die, hoops on safe places, cones at the lanes ---------- */
things.add(turned([[0, LOW], [.7, LOW], [.72, LOW + .05], [.7, LUDO.mat - .004], [.66, LUDO.mat], [0, LUDO.mat]], 36, { c: linear('#2f5f6c'), gloss: .35 }, .01))
things.add(tube(Array.from({ length: 41 }, (_, i) => [Math.cos(i / 40 * TAU) * .68, LUDO.mat - .002, Math.sin(i / 40 * TAU) * .68]), .022, 6, clay('#f0e7d2', .4), false))
for (const s of SAFE) { const p = onWay(s), N = 30, r = .435, loop = Array.from({ length: N + 1 }, (_, i) => { const a = i / N * TAU; return [p.x + Math.cos(a) * r, .034 + .006 * Math.sin(a * 3 + s), p.z + Math.sin(a) * r * 1.06] }); things.add(tube(loop, .036, 7, (t) => ({ c: linear(Math.floor(t * 12) % 2 ? '#f4efe2' : '#1f9a93'), gloss: .8 }), false)) }
for (const c of [0, 1, 2, 3]) { const [x, z] = lane(c, 4), s = c < 2 ? -1 : 1, side = c === 0 || c === 3 ? 1 : -1; if (c === 1 || c === 3) { put(cone(.3), x + side * .78, z + s * .1, c, 1); put(cone(.3), x + side * .8, z - s * 1.5, c + 1, 1) } }
note('hoops')
/* ---------- Things that training needs. Nothing of it stands on a place ---------- */
/** A dummy for free kicks: a flat figure on a spring foot. */
const dummy = (hex) => { const m = new Mesh(), f = melt(.05, limb([[0, .22, 0, .1], [0, .62, 0, .15]]), limb([[-.17, .7, 0, .07], [.17, .7, 0, .07]]), egg([0, .93, 0], [.1, .12, .1])), flat = (p) => f([p[0], p[1], p[2] * 2.1]) * .6; m.add(skin(flat, [-.3, .05, -.16, .3, 1.1, .16], .06, (p) => ({ c: linear(p[1] > .5 && p[1] < .6 ? '#f2ead6' : hex), gloss: .5 }))); m.add(turned([[0, 0], [.2, 0], [.2, .05], [.06, .08], [.05, .16], [0, .16]], 12, steel('#50585e'))); return m }
const hurdle = (hex) => { const m = new Mesh(); for (const s of [-1, 1]) m.add(tube([[s * .32, .02, .14], [s * .32, .02, 0], [s * .32, .3, 0]], .022, 5, clay('#f0e8d6'))); m.add(tube([[-.34, .3, 0], [.34, .3, 0]], .028, 6, (t) => clay(Math.floor(t * 4.99) % 2 ? '#f0e8d6' : hex, .6))); return m }
const bag = () => { const m = new Mesh(); m.add(soccerBall(.25, clay('#f0e8d6', .5), clay('#2b2b33', .5), 2)); m.place(soccerBall(.25, clay('#f0e8d6', .5), clay('#b8382e', .5), 2), [.46, 0, .1], 1); m.place(soccerBall(.25, clay('#f2d256', .5), clay('#2b2b33', .5), 2), [.2, .02, .44], 2); m.place(soccerBall(.25, clay('#f0e8d6', .5), clay('#2f6fb0', .5), 2), [.22, .36, .18], .5); return m }
const bird = () => { const body = melt(.03, egg([0, .1, 0], [.06, .055, .09]), egg([0, .155, -.075], [.043, .042, .045])), tail = limb([[0, .1, .07, .022], [0, .12, .2, .01]]), beak = limb([[0, .152, -.11, .014], [0, .148, -.145, .003]]), all = (p) => Math.min(body(p), tail(p), beak(p)); return skin(all, [-.09, 0, -.17, .09, .22, .23], .021, (p) => ({ c: linear(beak(p) < .004 ? '#3a3230' : p[2] > .06 || p[1] > .17 ? '#3c4148' : p[1] < .09 ? '#f2eee2' : '#8b9199'), gloss: .45 })) }
put(bag(), 7.5, 2.75, .4, 1, .25); put(crate(['#3c8fb0', '#3c8fb0', null, '#3c8fb0', '#d79b32', '#3c8fb0']), -7.45, 2.55, .3, .95)
for (const [x, z, a] of [[-9.3, -2.4, .3], [-9.6, -1.0, .2], [-9.8, .4, .12]]) put(dummy('#e8a52c'), x, z, a, 1.15)
for (const [x, z, a] of [[9.3, -3.0, .2], [9.55, -1.7, .15], [9.7, -.4, .1]]) put(hurdle('#d2452f'), x, z, a + TAU / 4, 1.15)
put(soccerBall(.25, clay('#f0e8d6', .5), clay('#2b2b33', .5), 2), 5.05, -2.9, .6, .9, .22); put(soccerBall(.25, clay('#f0e8d6', .5), clay('#2b2b33', .5), 2), -5.1, 3.55, 1.6, .9, .22)
put(bird(), -2.95, 4.05, 2.1, 1.25); put(bird(), -3.25, 3.55, .7, 1.2); put(bird(), 3.2, -3.9, -1, 1.25)
for (const [x, z] of [[-8.5, 3.9], [-9.3, 4.6], [8.5, 4.3], [9.4, 3.4], [10.3, 2.3], [-10.4, 3.2]]) put(cone(.42), x, z, x)
/* Clay trees and a hedge outside, mostly for their shade. */
const leaf = (x, z, tall, r, seed, out) => { const q = random(seed); for (let i = 0; i < 9; i++) { const a = q() * TAU, d = r * .75 * Math.sqrt(q()), y = tall + (q() - .4) * r * 1.3; out.place(ball(r * (.3 + q() * .22), 6, { c: mixed(linear('#4f7d37'), linear('#86a848'), q()), gloss: .3 }, .85), [x + Math.cos(a) * d, LOW + y, z + Math.sin(a) * d]) } out.add(tube([[x, LOW, z], [x + .1, LOW + tall * .5, z], [x, LOW + tall, z]], .14, 7, wood('#6f4c30', 1))) }
leaf(11.6, -8.1, 4.6, 2.0, 3, veil); leaf(13.4, -4.2, 4.9, 1.9, 5, veil); leaf(15, .5, 5.2, 2, 9, veil); leaf(8.6, -10.4, 5.0, 2.1, 12, veil)
for (let i = 0; i < 10; i++) { const x = -11.2 + i * .1, z = -6 + i * .5; if (i < 3) put(weeds(rand, 9, .5), x + .2, z + 1) }
note('training')
/* ---------- Blades: thick along the edges of path and benches, thin elsewhere ---------- */
{
  const free = (x, z) => { const [d] = toPath(x, z); if (d < .5) return 0; for (let c = 0; c < 4; c++) { for (let k = 0; k < 5; k++) { const [a, b] = lane(c, k); if (Math.abs(x - a) < .48 && Math.abs(z - b) < .58) return 0 } const [a, b] = goalAt(c); if (Math.abs(x - a) < .72 && Math.abs(z - b) < .92) return 0; for (let n = 0; n < 4; n++) { const [p, q] = yard(c, n); if (Math.abs(x - p) < .52 && Math.abs(z - q) < .56) return 0 } } if (Math.hypot(x, z) < .76) return 0; return d < .62 ? 1 : .3 }
  for (let tries = 0, n = 0; tries < 60000 && n < 250; tries++) { const X = -10.8 + rand() * 21.6, Z = -6.6 + rand() * 12.8, f = free(X, Z); if (rand() > f * .8) continue; n++
    for (let b = 0, many = 4 + Math.floor(rand() * 5); b < many; b++) { const w = rand() * TAU, far = rand() * .11, x = X + Math.cos(w) * far, z = Z + Math.sin(w) * far; if (!free(x, z)) continue
      const h = .08 + rand() * .11, r = .024 + rand() * .012, y = turf(x, z) - .01, lean = .03 + rand() * .08, c = mixed(linear('#5c9140'), linear('#a9c65a'), rand() ** 1.3), ids = [0, 1, 2].map((k) => { const q = w + k / 3 * TAU; return things.point([x + Math.cos(q) * r, y, z + Math.sin(q) * r], [Math.cos(q) * .35, .93, Math.sin(q) * .35], { c: dim(c, .8), gloss: .3 }, [x, z]) }), t = things.point([x + Math.cos(w) * lean, y + h, z + Math.sin(w) * lean], [Math.cos(w) * .2, .97, Math.sin(w) * .2], { c, gloss: .6 }, [x, z])
      for (let k = 0; k < 3; k++) things.idx.push(ids[k], t, ids[(k + 1) % 3]) } }
  for (let i = 0; i < 26; i++) { const x = -10 + rand() * 20, z = -6 + rand() * 11.6; if (free(x, z) !== .3) continue; put(flower(rand, ['#f4efe2', '#f4efe2', '#f2d24a'][i % 3]), x, z, 0, .8) }
}
note('blades')

/* ---------- Made by hand ---------- */
for (const m of [things, cloth]) for (let i = 0; i < m.pos.length; i += 3) { const [x, y, z] = [m.pos[i], m.pos[i + 1], m.pos[i + 2]]; if (y < .06) continue; m.pos[i] += noise(x * 1.3, z * 1.3, y * 2 + 1) * .012; m.pos[i + 2] += noise(x * 1.3, z * 1.3, y * 2 + 30) * .012 }

/* ---------- Light ---------- */
// Towels and flags go away when nobody plays a seat, so the wood below them must not keep their shadow.
const all = new Mesh().add(things).add(ground).add(shirts).add(cloth), o = { key, wide: .022, suns: fast ? 12 : 32, skies: fast ? 20 : 64, far: 3 }, lit = new Mesh().add(all).add(veil), bare = new Mesh().add(things).add(ground).add(shirts).add(veil)
for (const m of [things, cloth]) { const { sun, sky } = await bake(m === things ? bare : lit, m.pos, m.nor, { ...o, lift: .012 }); for (let i = 0; i < m.points; i++) { m.surf[i * 4] = (m.surf[i * 4] ?? 1) * (.12 + .88 * sky[i]); m.surf[i * 4 + 1] = sun[i] } }
{
  const W = fast ? 1024 : 2048, H = Math.round(W * field[3] / field[2]), w = W >> 1, h = H >> 1, points = [], normals = [], occluder = new Mesh().add(things).add(cloth).add(veil)
  const near = new Float32Array(w * h), along = new Float32Array(w * h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = field[0] + (i + .5) / w * field[2], z = field[1] + (j + .5) / h * field[3], [d, s] = toPath(x, z); near[j * w + i] = d; along[j * w + i] = s; points.push(x, d < wide ? .02 : Math.max(turf(x, z), LOW) + .03, z); normals.push(0, 1, 0) }
  const { sun, sky } = await bake(occluder, points, normals, o), out = new Uint8Array(W * H * 3)
  const soft = (a) => { const b = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const k = (2 - Math.abs(x)) * (2 - Math.abs(y)); s += a[Math.min(Math.max(j + y, 0), h - 1) * w + Math.min(Math.max(i + x, 0), w - 1)] * k; n += k } b[j * w + i] = s / n } return b }, S = soft(sun), K = soft(sky)
  const at = (a, u, v) => { const x = Math.min(Math.max(u * w - .5, 0), w - 1.001), y = Math.min(Math.max(v * h - .5, 0), h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - g) + (a[(j + 1) * w + i] * (1 - f) + a[(j + 1) * w + i + 1] * f) * g }
  const line = (d, thick) => smooth(thick + .014, thick - .014, d)
  // Arrows on the path, away from first and safe places.
  const arrows = [3, 10, 16, 23, 29, 36, 42, 49].map((s) => onWay(s))
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + .5) / W, v = (j + .5) / H, x = field[0] + u * field[2], z = field[1] + v * field[3], d = at(near, u, v) + noise(x * 3, z * 3, 2) * .008, on = d < wide, k = (j * W + i) * 3; let paint = 0, dirt = 0
    if (on) {
      paint = .9 * line(Math.abs(d - .375), .024)
      for (const a of arrows) { const ex = x - a.x, ez = z - a.z; if (Math.abs(ex) > .4 || Math.abs(ez) > .4) continue; const f = ex * a.dx + ez * a.dz, q = Math.abs(ex * a.dz - ez * a.dx); paint = Math.max(paint, line(Math.abs(f + q * .9 - .12), .05) * (q < .22 ? 1 : 0)) }
      paint *= .45 + .55 * smooth(-.3, .1, fbm(x * 1.8, z * 1.8, 4, 3) + .12); dirt = .3 * smooth(.1, .5, fbm(x * 2.4, z * 2.4, 11, 3))
    } else {
      // Chalk of an old pitch under the training course: a half-way line and the circle around the die.
      paint = .75 * line(Math.abs(Math.hypot(x, z / DEEP) - .98), .022); if (Math.abs(x) > 6.9) paint = Math.max(paint, .8 * line(Math.abs(Math.abs(x) - 8.35), .04), .8 * line(Math.abs(Math.abs(z) - 5.9), .04))
      paint *= smooth(-.35, .05, fbm(x * 1.3, z * 1.3, 4, 3) + .1); dirt = .28 * smooth(.15, .5, fbm(x * 1.1 + 5, z * 1.1, 11, 4))
    }
    out[k] = Math.round(at(S, u, v) * 255); out[k + 1] = Math.round(at(K, u, v) * 255); out[k + 2] = Math.round(Math.min(Math.max(.5 + paint * .5 - dirt * .5 * (1 - paint), 0), 1) * 255)
  }
  webp(fileURLToPath(new URL('../public/textures/ludo.webp', import.meta.url)), out, W, H, ['-q', '84', '-sharp_yuv', '-m', '6'])
}
let before = 0; for (const [n, t] of Object.entries(count)) { console.log(' ', n, t - before); before = t }
save(fileURLToPath(new URL('../public/models/ludo.bin', import.meta.url)), [ground, things, shirts, cloth])
