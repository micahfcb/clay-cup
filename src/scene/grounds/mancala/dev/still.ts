/** One still play frame of mancala. ?clubs=a,b ?away=1 ?fine=0.6 ?n=4,4,... (14 numbers) ?zoom=x,z,angle ?ball=sun */
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import type { Cell } from '../../../../contract.ts'
import { loadTexture } from '../../../assets.ts'
import { fit } from '../../../camera.ts'
import { colors } from '../../../kit.ts'
import { createMarks, createShades, MARK } from '../../../quads.ts'
import { look, setLight } from '../../../shade.ts'
import { actor, createTroupe, type Actor } from '../../../troupe.ts'
import type { Ground } from '../../../ground.ts'
import type { Ball } from '../../../../contract.ts'
import { ball } from '../../../pieces/balls.ts'
import { geometry } from '../../../geometry.ts'
import { open } from '../index.ts'
const q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!
const r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(Number(q.get('dpr') ?? 1)); r.setSize(innerWidth, innerHeight, false)
const [clay, asphalt, emblems] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/asphalt.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]), shared = { clay, asphalt, emblems }
const ground = await open(shared) as Required<Ground>, s = new Scene(), cam = new PerspectiveCamera(); setLight(ground.light); look.uLightMap.value = ground.baked; look.uField.value.set(...ground.field)
look.uPixel.value.set(1 / (innerWidth * r.getPixelRatio()), 1 / (innerHeight * r.getPixelRatio()))
const clubs = (q.get('clubs') ?? 'barcelona,realmadrid').split(','), kits = clubs.map((club, i) => colors({ club, away: q.get('away') === String(i) })), fine = Number(q.get('fine') ?? 1)
const troupe = createTroupe({ ...ground.pieces, model: () => geometry(ball((q.get('ball') ?? 'clay') as Ball, kits, fine < 0.9 ? 2 : 3), true) }, kits, shared, fine, 64), shades = createShades(72), marks = createMarks(40)
ground.dress(kits, false); s.add(ground.root, troupe.root, shades.mesh, marks.mesh)
const counts = (q.get('n') ?? '3,0,5,2,12,1,7,1,0,4,5,3,1,4').split(',').map(Number), actors: Actor[] = [], p = new Vector3(), tally = new Map<Cell, number>()
let id = 0; counts.forEach((n, cell) => { tally.set(cell, n); for (let k = 0; k < n; k++) { const a = actor('stone', 0, id * 1.37 + 2); ground.pose({ id, kind: 'stone', seat: null, cell, stack: k }, [], Object.assign(a, { still: false })); actors.push(a); id++ } }); ground.tally(tally)
const b = ground.pieces.body('stone')
for (const a of actors) { const f = ground.under(a.pos.x, a.pos.z); shades.put(a.pos.x, a.pos.z, b.radius, a.pos.y - f, b.height, 1, f) }
if (!q.has('bare')) { for (let c = 0; c < 6; c++) if (counts[c]) { ground.at(c, p); marks.put(MARK.from, p.x, 0, p.z, ground.spot(c), 1, c) } ground.at(9, p); marks.put(MARK.last, p.x, 0, p.z, ground.spot(9), 0.9, 9) }
troupe.draw(actors); shades.done(); marks.done(); fit(cam, ground.frame, innerWidth / innerHeight)
if (q.has('zoom')) { const [x, z, a] = q.get('zoom')!.split(',').map(Number); cam.fov = a; cam.lookAt(x, 0, z); cam.updateProjectionMatrix() }
r.render(s, cam); document.title = `${r.info.render.calls} calls, ${r.info.render.triangles} triangles`; requestAnimationFrame(() => requestAnimationFrame(() => { (window as any).ready = true }))
