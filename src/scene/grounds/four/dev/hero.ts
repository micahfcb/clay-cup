/** One still play frame of four in a row, for judging the finish. */
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { loadTexture } from '../../../assets.ts'
import { fit } from '../../../camera.ts'
import { colors } from '../../../kit.ts'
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
s.add(ground.root, troupe.root)
const BOARD = q.has('empty') ? [] : q.has('full') ? ['oxoxoxo', 'xoxoxox', 'oxoxoxo', 'oxoxoxo', 'xoxoxox', 'oxoxoxo'] : q.has('mid') ? ['.......', '...o...', '..ox...', '.xxoox.', 'ooxxoxo', 'xoxooxx'] : ['.......', '.......', '...o...', '..xxo..', '.oxoox.', 'xoxoxxo'], actors: Actor[] = []
BOARD.forEach((row, z) => [...row].forEach((c, x) => { if (c === '.') return; const cell = z * 7 + x, a = actor('ball', c === 'o' ? 0 : 1, cell * 1.37 + 2); ground.at(cell, a.pos); actors.push(a) }))
if (!q.has('empty') && !q.has('full')) { const a = actor('ball', 0, 5); ground.at(47, a.pos); actors.push(a) }
troupe.draw(actors); fit(cam, { ...ground.frame, pitch: Number(q.get('pitch') ?? ground.frame.pitch) }, innerWidth / innerHeight)
if (q.has('zoom')) { const [z, x, y] = q.get('zoom')!.split(',').map(Number); cam.setViewOffset(innerWidth * z, innerHeight * z, innerWidth * (z * x - 0.5), innerHeight * (z * y - 0.5), innerWidth, innerHeight) }
r.render(s, cam); document.title = `${r.info.render.calls} calls, ${r.info.render.triangles} triangles`; Object.assign(window, { ready: true })

// For run/play/squint.py: where each ball is on the screen, and the middle of an empty hole.
const spot = (x: number, y: number, z: number) => { const v = new Vector3(x, y, z).project(cam), k = r.getPixelRatio(); return [(v.x * 0.5 + 0.5) * innerWidth * k, (0.5 - v.y * 0.5) * innerHeight * k] }, free = spot(-2, ground.at(8, new Vector3()).y + 0.415, 0.17)
Object.assign(window, { marks: actors.map((a) => { const [x, y] = spot(a.pos.x, a.pos.y + 0.415, 0.3); return { seat: a.seat, x, y, r: 20, bx: free[0], by: free[1] } }) })
