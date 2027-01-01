/** One still play frame of tic-tac-toe, for judging the finish. */
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { loadTexture } from '../../../assets.ts'
import { fit } from '../../../camera.ts'
import { colors } from '../../../kit.ts'
import { createShades } from '../../../quads.ts'
import { look, setLight } from '../../../shade.ts'
import { actor, createTroupe, type Actor } from '../../../troupe.ts'
import { dress } from '../../../../ui/kits.ts'
import { open } from '../index.ts'
const q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!
const r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(Number(q.get('dpr') ?? devicePixelRatio)); r.setSize(innerWidth, innerHeight, false)
const [clay, asphalt, emblems] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/asphalt.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]), shared = { clay, asphalt, emblems }
const ground = await open(shared), s = new Scene(), cam = new PerspectiveCamera(); setLight(ground.light); look.uLightMap.value = ground.baked; look.uField.value.set(...ground.field); look.uFocus.value.set(...ground.focus!)
look.uPixel.value.set(1 / (innerWidth * r.getPixelRatio()), 1 / (innerHeight * r.getPixelRatio()))
const clubs = (q.get('clubs') ?? 'barcelona,realmadrid').split(','), troupe = createTroupe(ground.pieces, dress(clubs).map(colors), shared, Number(q.get('fine') ?? 1), 48)
const shades = createShades(40); s.add(ground.root, troupe.root, shades.mesh)
const BOARD = ['x.o', '.ox', 'o.x'], actors: Actor[] = [], put = (kind: string, seat: 0 | 1, cell: number) => { const a = actor(kind, seat, cell * 1.37 + 2); ground.at(cell, a.pos); a.yaw = cell < 9 ? Math.sin(cell * 7.7) * 0.09 : 0; actors.push(a); const b = ground.pieces.body(kind); if (cell < 9) shades.put(a.pos.x, a.pos.z, b.shade ?? b.radius, 0, b.height, 1, 0) }
if (!q.has('empty')) { BOARD.join('').split('').forEach((c, i) => { if (c !== '.') put(c === 'o' ? 'ball' : 'boots', c === 'o' ? 0 : 1, i) }); put('point', 0, 9); put('point', 0, 10); put('point', 1, 14) }
shades.done(); troupe.draw(actors); fit(cam, { ...ground.frame, pitch: Number(q.get('pitch') ?? ground.frame.pitch) }, innerWidth / innerHeight)
if (q.has('zoom')) { const [z, x, y] = q.get('zoom')!.split(',').map(Number); cam.setViewOffset(innerWidth * z, innerHeight * z, innerWidth * (z * x - 0.5), innerHeight * (z * y - 0.5), innerWidth, innerHeight) }
r.render(s, cam); document.title = `${r.info.render.calls} calls, ${r.info.render.triangles} triangles`; Object.assign(window, { ready: true })

// For run/play/squint.py: where each piece is on the screen, and a point of the empty yard beside it.
const spot = (x: number, y: number, z: number) => { const v = new Vector3(x, y, z).project(cam), k = r.getPixelRatio(); return [(v.x * 0.5 + 0.5) * innerWidth * k, (0.5 - v.y * 0.5) * innerHeight * k] }, free = [[0, -1], [-1, 0], [0, 1]].map(([x, z]) => spot(x, 0, z))
Object.assign(window, { marks: actors.slice(0, 6).map((a, i) => { const [x, y] = spot(a.pos.x, 0.36, a.pos.z); return { seat: a.seat, x, y, r: 20, bx: free[i % 3][0], by: free[i % 3][1] } }) })
