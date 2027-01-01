/** One still play frame of any ground after some random moves. ?game=ludo&clubs=a,b&moves=60&seed=3&viewer=0&fine=1&dpr=1&lift=id&over (menu camera: picture) */
import { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import type { GameId, Seat } from '../../../../contract.ts'
import { loadGame } from '../../../../sim/index.ts'
import { loadTexture } from '../../../assets.ts'
import { fit } from '../../../camera.ts'
import { GROUNDS, poseOf } from '../../../ground.ts'
import { colors } from '../../../kit.ts'
import { createMarks, createShades, MARK } from '../../../quads.ts'
import { look, setLight } from '../../../shade.ts'
import { actor, createTroupe } from '../../../troupe.ts'
const q = new URLSearchParams(location.search), id = (q.get('game') ?? 'ludo') as GameId, canvas = document.querySelector('canvas')!, flip = q.has('flip')
const r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(Number(q.get('dpr') ?? devicePixelRatio)); r.setSize(innerWidth, innerHeight, false)
const [clay, asphalt, emblems] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/asphalt.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]), shared = { clay, asphalt, emblems }
const ground = await (await GROUNDS[id]!()).open(shared), game = await loadGame(id), s = new Scene(), cam = new PerspectiveCamera(); setLight(ground.light); look.uLightMap.value = ground.baked; look.uField.value.set(...ground.field); look.uFocus.value.set(...(ground.focus ?? [0, 0, 5.4, 12])); look.uPixel.value.set(1 / (innerWidth * r.getPixelRatio()), 1 / (innerHeight * r.getPixelRatio()))
const clubs = (q.get('clubs') ?? 'barcelona,realmadrid').split(','), kits = clubs.map((c) => colors({ club: c.replace('*', ''), away: c.includes('*') })), troupe = createTroupe(ground.pieces, kits, shared, Number(q.get('fine') ?? 1), 64), shades = createShades(90), marks = createMarks(96)
ground.dress?.(kits, flip); s.add(ground.root, troupe.root, shades.mesh, marks.mesh)
let state = game.start(Number(q.get('seed') ?? 3), clubs.length), x = Number(q.get('seed') ?? 3); const next = () => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return x / 4294967296 }
for (let i = 0; i < Number(q.get('moves') ?? 60); i++) { if (game.result(state)) break; const m = game.moves(state); state = game.apply(state, m[Math.floor(next() * m.length)]) }
const viewer = q.has('viewer') ? (Number(q.get('viewer')) as Seat) : 0, list = game.pieces(state, viewer), lift = Number(q.get('lift') ?? -1), fly = look.uFlyer.value; fly.forEach((f) => (f.w = 0))
if (q.has('time')) ground.step?.(Number(q.get('time')), false)
const actors = list.map((p) => { const o = poseOf(ground, p, list, flip), a = actor(p.kind, p.seat ?? ground.owner?.(p) ?? 0, p.id * 1.37 + 2), b = ground.pieces.body(p.kind); a.pos.copy(o.pos); a.yaw = o.yaw; a.lean = o.lean; a.size = o.size; if (p.id === lift) { a.pos.y += 0.62; a.lean = [0.15, -0.07]; fly[0].set(a.pos.x, a.pos.y + b.height / 2, a.pos.z, b.radius) } const f = ground.under(a.pos.x, a.pos.z); shades.put(a.pos.x, a.pos.z, b.radius * o.size, a.pos.y - f, b.height * o.size, 1, f, b.box && [b.box[0] * o.size, b.box[1] * o.size, a.yaw]); return a })
const here = list.find((p) => p.id === lift), v = actors[0]?.pos.clone(), all = game.moves(state).map((m) => game.path(state, m))
if (here) for (const p of all) if (p.length > 1 && p[0] === here.cell) { ground.at(p[1], v!); marks.put(MARK.to, v!.x, v!.y, v!.z, ground.spot?.(p[1]) ?? ground.size, 1) }
if (!here && q.has('from')) for (const c of new Set(all.map((p) => p[0]))) { ground.at(c, v!); marks.put(MARK.from, v!.x, v!.y, v!.z, ground.spot?.(c) ?? ground.size, 1) }
troupe.draw(actors); shades.done(); marks.done(); fit(cam, ground.frame, innerWidth / innerHeight)
const spots = ground.cells.map((c) => { ground.at(c, v!); v!.project(cam); return [c, Math.round((v!.x * 0.5 + 0.5) * innerWidth), Math.round((0.5 - v!.y * 0.5) * innerHeight)] })
if (q.has('ui')) { const k = Math.min(Math.max(60, innerHeight * 0.146), 132), e = Math.min(Math.max(8, innerHeight * 0.02), 20), g = Math.min(Math.max(6, innerHeight * 0.017), 16) * 1.5, add = (st: string) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;background:#2c3350;opacity:.8;border-radius:22%;${st}`; document.body.append(d) }; for (const side of ['left', 'right']) { for (const i of [0, 1]) add(`${side}:${e}px;bottom:${e + i * (k + g)}px;width:${k}px;height:${k}px`); add(`${side}:${e}px;top:${e}px;width:${innerHeight * 0.16}px;height:${innerHeight * 0.13}px`) } }
r.render(s, cam); document.title = `${r.info.render.calls} calls, ${r.info.render.triangles} triangles`; Object.assign(window, { spots, state, list }); requestAnimationFrame(() => requestAnimationFrame(() => Object.assign(window, { ready: true })))
