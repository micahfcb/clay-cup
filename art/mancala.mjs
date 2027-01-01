/**
 * The beach for mancala: sand with fourteen hollows, the sea with rolls of clay as waves, and beach life, with baked light.
 * Writes public/models/mancala.bin (1: sand, 2: scenery) and public/textures/mancala.webp (red: sun, green: sky, blue: pale
 * marks above the middle, wet places and prints below it). Run: node art/mancala.mjs [fast]
 */
import { fileURLToPath } from 'node:url'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { webp } from './lib/image.mjs'
import { fbm, smooth } from './lib/noise.mjs'
import { ball, block, brass, dim, linear, Mesh, mixed, noise, random, TAU, tube, weeds, wood } from './lib/things.mjs'
import { boat, bucket, castle, cooler, crab, driftwood, flipflop, gull, palm, parasol, ring, rock, shell, spade, starfish, surfboard } from './mancala-things.mjs'
import { colors } from '../src/scene/kit.ts'
import { dressing } from '../src/scene/grounds/mancala/dress.ts'
import { BEACH, rim, sand, shore } from '../src/scene/grounds/mancala/layout.ts'

const { key, field, half } = BEACH, fast = process.argv.includes('fast'), rand = random(8), count = {}
const floor = new Mesh(), things = new Mesh()
const DRY = linear('#dbb68c'), WARM = linear('#c69468'), WET = linear('#8c5f45'), DEEP = linear('#5c3c2e')
const CASTLE = [2.5, 4.08]
const inPlay = (x, z) => Math.max(Math.abs(x) - half[0], Math.abs(z) - half[1])
/** Height of the whole beach: hollows, small dunes outside the pitch, and the slope into the water. */
function beach(x, z) {
  const out = smooth(.1, 1.6, inPlay(x, z)), s = z - shore(x)
  let y = sand(x, z) + fbm(x * 1.1, z * 1.1, 3, 3) * (.018 + .2 * out * smooth(.2, 1.6, s)) + .11 * out * smooth(3.3, 6, z)
  y += .1 * smooth(.95, .5, Math.hypot(x - CASTLE[0], z - CASTLE[1]))
  y -= .15 * smooth(.9, -.3, s) + .3 * smooth(-.1, -1.5, s)
  return y
}
const hollow = (x, z) => { let k = 9; for (let c = 0; c < 14; c++) k = Math.min(k, rim(c, x, z)); return k }
/* ---------- Sand: close lines where the hollows are ---------- */
{
  const lines = (a, b, f0, f1, fine, wide) => { const out = []; let p = a; while (p < b - 1e-6) { out.push(p); p += p > f0 - 1e-6 && p < f1 ? fine : Math.min(wide, p < f0 ? Math.max(f0 - p, .02) : 9) } out.push(b); return out }
  const xs = lines(field[0], field[0] + field[2], -6, 6, .115, .4), zs = lines(field[1], field[1] + field[3], -2.16, 2.16, .108, .36).filter((z) => z > -6), ids = []
  for (const z of zs) { const row = []; for (const x of xs) {
    const e = .012, y = beach(x, z), nx = -(beach(x + e, z) - beach(x - e, z)) / 2 / e, nz = -(beach(x, z + e) - beach(x, z - e)) / 2 / e, l = Math.hypot(nx, 1, nz), k = hollow(x, z), s = z - shore(x), n = fbm(x * .6, z * .6, 2, 3)
    let c = mixed(DRY, WARM, smooth(-.3, .4, n)); c = mixed(c, WET, smooth(1.22, .94, k) * .85); c = mixed(c, DEEP, smooth(.95, .45, k) * .85); const wet = smooth(.75 + .2 * noise(x * .8, 3), .2, s); c = mixed(c, WET, wet); c = mixed(c, linear('#5f8f7e'), smooth(.0, -.7, s))
    row.push(floor.point([x, y, z], [nx / l, 1 / l, nz / l], { c, gloss: .16 + .6 * wet + .25 * smooth(1, .6, k) }, [x * .46 + .2, z * .46]))
  } ids.push(row) }
  for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < xs.length; i++) floor.idx.push(ids[j][i], ids[j + 1][i + 1], ids[j][i + 1], ids[j][i], ids[j + 1][i], ids[j + 1][i + 1])
}
/* ---------- Sea: rolls of turquoise clay, glazed, with coils of foam ---------- */
const LEVEL = -.13, roll = (x, z) => { const s = shore(x) - z, p = s * 2.1 + .5 * noise(x * .35, z * .3, 5) + .18 * Math.sin(x * .8); return [s, p] }
{
  const A = linear('#86c9b4'), B = linear('#2f9d9c'), C = linear('#156c80'), D = linear('#0d4a63'), nx = 74, nz = 28, sea = new Mesh()
  const at = (u, v) => { const x = field[0] + u * field[2], z = shore(x) + .12 + (field[1] - shore(x) - .12) * v, [s, p] = roll(x, z), w = Math.abs(Math.sin(p * Math.PI / 2)); return [x, LEVEL + .24 * w ** .7 * smooth(.1, .9, s) + .03 * noise(x * 1.4, z * 1.4, 9), z] }
  sea.skin(nx, nz, at, { flip: true, look: (u, v, p) => { const s = shore(p[0]) - p[2], [, q] = roll(p[0], p[2]), h = Math.abs(Math.sin(q * Math.PI / 2)); let c = mixed(A, B, smooth(0, .7, s)); c = mixed(c, C, smooth(.6, 2, s)); c = mixed(c, D, smooth(1.8, 4.2, s)); return { c: dim(mixed(c, A, .34 * h ** 4), .66 + .42 * h), gloss: 1 } }, uv: (_u, _v, p) => [p[0] * .8, p[2] * 1.6] })
  things.add(sea); count.sea = sea.triangles
  const foam = new Mesh(), white = { c: linear('#f7f5ea'), gloss: .5 }
  const coil = (away, r, from, to, seed, gaps) => { let line = []; const end = () => { if (line.length > 2) foam.add(tube(line, (t) => r * (.35 + .65 * Math.sin(Math.PI * Math.min(Math.max(t, .03), .97)) ** .4) * (1 + .18 * Math.sin(t * line.length * 1.9 + seed)), 5, white)); line = [] }; for (let x = from; x < to; x += .25) { const z = shore(x) - away + .07 * Math.sin(x * 3.1 + seed) + .05 * noise(x * 2, seed), s = shore(x) - z, y = away < .05 ? LEVEL + .06 : at((x - field[0]) / field[2], (shore(x) + .12 - z) / (shore(x) + .12 - field[1]))[1]; if (gaps && noise(x * .9 + seed * 3, seed) > .22) end(); else line.push([x, y + r * .25, z]) } end() }
  coil(0, .062, -9.5, 9.5, 1, false); coil(.19, .034, -9.5, 9.5, 4, true); coil(.5, .03, -9.5, 9.5, 8, true); coil(.96, .045, -9.5, 9.5, 2, true); coil(1.9, .045, -9.5, 9.5, 6, true); coil(2.9, .04, -9.5, 9.5, 3, true)
  things.add(foam); count.foam = foam.triangles
}
/* ---------- The pitch: blue tape on brass pegs ---------- */
{
  const [, d] = half, w = BEACH.goal.line, tape = new Mesh(), blue = linear('#2c83b5')
  const strip = (a, b, n) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); tape.skin(n, 3, (u, v) => { const k = (v - .5) * .085, wob = .014 * Math.sin(u * L * 3 + a[0]), x = a[0] + dx * u - dz / L * (k + wob), z = a[1] + dz * u + dx / L * (k + wob), e = Math.min(v, 1 - v); return [x, beach(x, z) + .05 + .006 * Math.sin(u * L * 5) - (e < .01 ? .05 : 0), z] }, { vs: [0, .04, .96, 1], flip: false, look: () => ({ c: blue, gloss: .25 }) }); for (const t of [.012, .33, .67, .988]) { const x = a[0] + dx * t, z = a[1] + dz * t; tape.place(ball(.04, 4, brass(), .7), [x, beach(x, z) + .07, z]) } }
  const D = d - .06; strip([-w, D], [w, D], 26); strip([w, -D], [-w, -D], 26); for (const s of [-1, 1]) { strip([s * w, D * s], [s * w, 2.1 * s], 5); strip([s * w, -2.1 * s], [s * w, -D * s], 5) } strip([0, D], [0, -D], 18)
  things.add(tape); count.tape = tape.triangles
}
/* ---------- Beach life: above and below the pitch, calm in the middle ---------- */
const put = (name, m, x, z, yaw = 0, scale = 1, y = 0, pitch = 0, tilt = 0) => { count[name] = (count[name] ?? 0) + m.triangles; things.place(m, [x, beach(x, z) + y, z], yaw, scale, pitch, tilt) }
const veil = new Mesh(), tree = palm(rand, 4.7); put('palm', tree, 7.4, -3.1, .4)
put('parasol', parasol(linear('#e8503a'), linear('#f8ecd2'), 1, 1.35), -2.75, -3.78, .1, 1, 0, .1, .06)
put('cooler', cooler(), -3.75, -3.5, .35, .9); put('boat', boat('#d9472f', '#f0b53c'), 2.1, -4.6, -.35, .66, .26, .05, .04)
put('boards', surfboard('#f3b53a', '#e24a33', 2), 3.35, -3.62, -.35, .82, 0, -.28, .14); put('boards', surfboard('#3fb0ae', '#f5ead2', 2), 3.85, -3.7, -.2, .82, 0, -.25, -.1)
put('drift', driftwood(rand, 1.7), .55, -3.5, .12); put('gull', gull(), .95, -3.48, 2.6, 1, .16); put('crab', crab(), -1.35, -3.38, .5, .85)
put('ring', ring('#f6efe0', '#ee7a3a'), -5.2, -4.95, .2, 1.05, .26, .1)
put('rock', rock(.5, 2), -7.6, -4.2); put('rock', rock(.62, 9), 6.6, -5.6, 2, 1, .2);
for (let i = 0; i < 4; i++) { const x = -2.2 + i * 1.1, z = -6.6 + .25 * Math.sin(i); put('buoy', ball(.16, 7, (p) => ({ c: Math.abs(p[1]) < .05 ? linear('#f7efdf') : linear('#ef6a2c'), gloss: .8 })), x, z, 0, 1, .4) }
put('castle', castle(linear('#cb9a68'), rand), ...CASTLE, -.25, .88); put('bucket', bucket('#2f9db0', linear('#c69468')), 1.35, 3.9, .7, .95); put('spade', spade('#e6502f'), 1.55, 4.5, .5, .95)
put('flops', flipflop('#f0b23a', '#e4472f'), -2.2, 3.85, 1.25, 1.05); put('flops', flipflop('#f0b23a', '#e4472f'), -1.86, 4.02, 1.6, 1.05)
put('star', starfish('#ea7a3d'), -3.35, 3.72, .4, .95); put('star', starfish('#d9557a', .2), 5.9, 3.55, 1); put('star', starfish('#ea7a3d', .2), 2.2, -3.42, 2, .9)
for (const [x, z, t, a] of [[-.95, 3.62, '#eda48f', .6], [.25, 4.45, '#f0c27e', 2.2], [3.95, 3.55, '#c9a6c8', 1], [-5.1, 3.45, '#f0c27e', 4], [-4.6, -3.5, '#eda48f', .3], [5.4, -3.4, '#f0c27e', 2], [0.02, 3.35, '#c9a6c8', 5], [-7.2, 1, '#eda48f', 2], [7.3, 1.8, '#f0c27e', 1]]) put('shells', shell(t, .1 + rand() * .05), x, z, a)
for (const [x, z, n, h] of [[-8.2, 3.6, 12, .9], [-7.6, 5, 12, 1], [8, 4.2, 12, 1], [7.5, 5.9, 12, .9], [-8.6, .2, 9, .7], [8.5, .6, 9, .7]]) put('grass', weeds(rand, n, h, ['#9fae58', '#c4b866', '#7f9a4a']), x, z)
put('towel', block(1.9, .05, 1.05, .024, (p) => ({ c: linear(Math.floor((p[0] + 9) * 3.2) % 2 ? '#f5ecd8' : '#e9785a'), gloss: .12 }), [24, 1, 4], false, { light: true }), -7.6, -1.2, .3); put('ball', ball(.34, 9, (p) => ({ c: linear(['#f5ecd8', '#e24a33', '#f5ecd8', '#2f9db0', '#f5ecd8', '#f0b23a'][Math.floor((Math.atan2(p[2], p[0]) / TAU + .5) * 6) % 6]), gloss: .9 })), 7.9, -.4, 0, 1, .33, .7, .4)
/* A wooden sign-post for very wide screens. */
{ const m = new Mesh(); m.add(tube([[0, 0, 0], [.02, .6, 0], [0, 1.25, 0]], .06, 7, wood('#a9794a', 1))); m.place(block(.9, .24, .06, .02, wood('#c08f58', 0), [5, 1, 1], false, { light: true }), [.12, 1.02, .05], 0, 1, 0, .06); put('post', m, -7.7, 2.2, .3) }
/* ---------- Made by hand ---------- */
for (let i = 0; i < things.pos.length; i += 3) { const [x, y, z] = [things.pos[i], things.pos[i + 1], things.pos[i + 2]], k = inPlay(x, z) < .1 ? .2 : 1; things.pos[i] += noise(x * 1.5, z * 1.5, y * 2 + 1) * .022 * k; things.pos[i + 2] += noise(x * 1.5, z * 1.5, y * 2 + 30) * .022 * k }

/* ---------- Light ---------- */
const kit = (club) => colors({ club, away: false }), worn = new Mesh().add(dressing(kit('barcelona'), 0, 1)).add(dressing(kit('realmadrid'), 1, -1))
const o = { key, wide: .008, suns: fast ? 10 : 32, skies: fast ? 20 : 64, far: 3 }
{
  const { sun, sky } = await bake(new Mesh().add(things).add(floor).add(worn), things.pos, things.nor, { ...o, lift: .012 })
  for (let i = 0; i < things.points; i++) { things.surf[i * 4] *= .15 + .85 * sky[i]; things.surf[i * 4 + 1] = sun[i] }
}
const prints = []
{ const r = random(5); const walk = (x, z, a, n, bend) => { for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; prints.push([x - Math.sin(a) * .12 * s, z + Math.cos(a) * .12 * s, a + s * .12, s]); x += Math.cos(a) * .42; z += Math.sin(a) * .42; a += bend + (r() - .5) * .1 } }; walk(-5.9, 5.3, -.55, 9, .06); walk(5.2, 4.9, -2.9, 5, .1); walk(-4.6, -3.3, .1, 4, .1); walk(6.6, 4.4, -1.9, 9, .03); walk(-6.6, 3.6, -1.5, 14, .01) }
{
  const W = fast ? 1024 : 2048, H = Math.round(W * field[3] / field[2]), w = W >> 1, h = H >> 1, points = [], normals = []
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = field[0] + (i + .5) / w * field[2], z = field[1] + (j + .5) / h * field[3]; points.push(x, Math.max(beach(x, z), LEVEL) + .022 + .07 * smooth(.0, .5, inPlay(x, z)) + .034 * smooth(1.15, .95, hollow(x, z)), z); normals.push(0, 1, 0) }
  const { sun, sky } = await bake(new Mesh().add(things).add(floor).add(worn).add(veil), points, normals, o), out = new Uint8Array(W * H * 3)
  const soft = (a) => { const b = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const X = Math.min(Math.max(i + x, 0), w - 1), Y = Math.min(Math.max(j + y, 0), h - 1), k = (2 - Math.abs(x)) * (2 - Math.abs(y)); s += a[Y * w + X] * k; n += k } b[j * w + i] = s / n } return b }, S = soft(sun), K = soft(sky)
  const at = (a, u, v) => { const x = Math.min(Math.max(u * w - .5, 0), w - 1.001), y = Math.min(Math.max(v * h - .5, 0), h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - g) + (a[(j + 1) * w + i] * (1 - f) + a[(j + 1) * w + i + 1] * f) * g }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + .5) / W, v = (j + .5) / H, x = field[0] + u * field[2], z = field[1] + v * field[3], k = (j * W + i) * 3, c = hollow(x, z) + .035 * noise(x * 5, z * 5, 2), s = z - shore(x)
    let pale = 0, dark = 0
    // Wet sand in the hollows, and the marks of the fingers that dug them.
    dark = .34 * smooth(1.02, .9, c) + .1 * smooth(.9, .5, c) * (1 + Math.sin(Math.atan2(z, x) * 90 + c * 5) * .0); pale = .3 * smooth(.07, .0, Math.abs(c - 1.1)) * smooth(-.2, .5, noise(x * 9, z * 9, 4))
    // Lines of a rake on the pitch, shells and small stones outside.
    if (c > 1.2 && inPlay(x, z) < 0) dark = Math.max(dark, .13 * smooth(.35, 1, Math.sin((z + .05 * Math.sin(x * 2.2) + .03 * noise(x * 3, z)) * 42)) * smooth(-.3, .3, noise(x * .9, z * .9, 8)))
    const grain = noise(x * 26, z * 26, 21); if (c > 1.15) { dark = Math.max(dark, .45 * smooth(.78, .88, grain)); pale = Math.max(pale, .7 * smooth(.86, .93, noise(x * 31 + 7, z * 31, 33))) }
    dark = Math.max(dark, .3 * smooth(.1, .5, fbm(x * .8 + 5, z * .8, 11, 4)) * smooth(-.1, .4, inPlay(x, z)))
    // A circle in the middle, drawn with a heel: a dark groove with a pale edge.
    { const q = Math.hypot(x, z * 1.02) - .47 + .02 * noise(x * 4, z * 4, 6); if (Math.abs(x) > .07) { dark = Math.max(dark, .5 * smooth(.045, .012, Math.abs(q)) * (.8 + .2 * noise(x * 12, z * 12))); pale = Math.max(pale, .42 * smooth(.035, .0, Math.abs(q - .062))) } }
    // The line of the last high wave, with small dark things in it.
    const tide = Math.abs(s - .78 - .1 * Math.sin(x * 1.4) - .06 * noise(x * 3, 2)); dark = Math.max(dark, .3 * smooth(.05, .0, tide), .7 * smooth(.09, .02, tide) * smooth(.25, .5, noise(x * 13, z * 13, 5)))
    for (const [px, pz, a, side] of prints) { const dx = x - px, dz = z - pz; if (Math.abs(dx) > .3 || Math.abs(dz) > .3) continue; const q = dx * Math.cos(a) + dz * Math.sin(a), r = -dx * Math.sin(a) + dz * Math.cos(a), foot = (Q, R) => Math.min(Math.hypot((Q - .05) / .1, R / .062), Math.hypot((Q + .09) / .065, R / .05), ...[0, 1, 2, 3, 4].map((t) => Math.hypot(Q - .175 + t * t * .004, R - side * (t - 1.6) * .027) / (t ? .017 : .023))), f = foot(q, r), g = foot(q - .018 * Math.cos(a + 2.8), r + .018 * Math.sin(a + 2.8)); dark = Math.max(dark, .55 * smooth(1.08, .9, f) * (g > .92 ? 1 : .55)); if (f > 1 && f < 1.3) pale = Math.max(pale, .4 * smooth(1.3, 1.1, f)) }
    out[k] = Math.round(at(S, u, v) * 255); out[k + 1] = Math.round(at(K, u, v) * 255); out[k + 2] = Math.round(Math.min(Math.max(.5 + pale * .5 - dark * .5 * (1 - pale), 0), 1) * 255)
  }
  webp(fileURLToPath(new URL('../public/textures/mancala.webp', import.meta.url)), out, W, H, ['-q', '84', '-sharp_yuv', '-m', '6'])
}
console.log(count, 'sand', floor.triangles, 'clothes', worn.triangles)
save(fileURLToPath(new URL('../public/models/mancala.bin', import.meta.url)), [floor, things])
