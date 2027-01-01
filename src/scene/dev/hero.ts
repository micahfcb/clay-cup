/** One still play frame, for judging the finish. ?w and ?h come from the window. */
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { loadTexture } from '../assets.ts'
import { fit } from '../camera.ts'
import { open } from '../grounds/checkers/index.ts'
import { colors } from '../kit.ts'
import { createMarks, createShades, MARK } from '../quads.ts'
import { look, setLight } from '../shade.ts'
import { actor, createTroupe, type Actor } from '../troupe.ts'
const q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!
const r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(Number(q.get('dpr') ?? devicePixelRatio)); r.setSize(innerWidth, innerHeight, false)
const [clay, asphalt, emblems] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/asphalt.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]), shared = { clay, asphalt, emblems }
const ground = await open(shared), s = new Scene(), cam = new PerspectiveCamera(); setLight(ground.light); look.uLightMap.value = ground.baked; look.uField.value.set(...ground.field)
look.uPixel.value.set(1 / (innerWidth * r.getPixelRatio()), 1 / (innerHeight * r.getPixelRatio()))
const clubs = (q.get('clubs') ?? 'barcelona,realmadrid').split(','), troupe = createTroupe(ground.pieces, clubs.map((club, i) => colors({ club, away: q.get('away') === String(i) })), shared, Number(q.get('fine') ?? 1), 12), shades = createShades(40), marks = createMarks(40)
s.add(ground.root, troupe.root, shades.mesh, marks.mesh)
// Seat 0 near the camera. K: king, o: lifted.
const BOARD = ['.b.b...b', 'b...b.b.', '.b...b..', '..b.....', '.a...b..', 'a.o...a.', '.a.a...a', 'a...A.a.']
const actors: Actor[] = [], p = new Vector3(); let lifted = -1
BOARD.forEach((row, z) => [...row].forEach((c, x) => { if (c === '.') return; const cell = z * 8 + x, a = actor(c === 'A' || c === 'B' ? 'king' : 'man', c === 'a' || c === 'A' || c === 'o' ? 0 : 1, cell * 1.37 + 2); ground.at(cell, a.pos); a.yaw = Math.sin(cell * 7.7) * ground.pieces.careless; if (c === 'o') { lifted = cell; a.pos.y = .62; a.lean = [.16, -.07] } actors.push(a) }))
for (const a of actors) { const b = ground.pieces.body(a.kind); shades.put(a.pos.x, a.pos.z, b.radius, a.pos.y, b.height, 1, 0); if (a.pos.y > .1) look.uFlyer.value[0].set(a.pos.x, a.pos.y + .15, a.pos.z, .42) }
const mark = (k: number, cell: number, own = 0) => { ground.at(cell, p); marks.put(k, p.x, 0, p.z, .5, 1, own) }
if (lifted >= 0) { mark(MARK.to, 33 + 2); mark(MARK.to, 33) }
mark(MARK.last, 17 + 2); mark(MARK.last, 26)
const dent = ground.floors[0].uniforms.uDent.value; ground.at(lifted, p); dent[0].set(p.x, p.z, .385, 1); ground.at(51, p); dent[1].set(p.x, p.z, .385, .8); ground.at(46 - 9, p); dent[2].set(p.x, p.z, .385, .6)
troupe.draw(actors); shades.done(); marks.done(); fit(cam, ground.frame, innerWidth / innerHeight)
r.render(s, cam); document.title = `${r.info.render.calls} calls, ${r.info.render.triangles} triangles`; requestAnimationFrame(() => requestAnimationFrame(() => { (window as any).ready = true }))
