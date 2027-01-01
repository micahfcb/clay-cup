/** One still play frame of reversi. ?clubs=a,b ?fine=0.6 ?full ?zoom=x,z,angle ?bare ?dpr=2 */
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import type { Seat } from '../../../../contract.ts'
import { loadTexture } from '../../../assets.ts'
import { fit } from '../../../camera.ts'
import type { Ground } from '../../../ground.ts'
import { colors } from '../../../kit.ts'
import { createMarks, createShades, MARK } from '../../../quads.ts'
import { look, setLight } from '../../../shade.ts'
import { actor, createTroupe, type Actor } from '../../../troupe.ts'
import { dress } from '../../../../ui/kits.ts'
import { open } from '../index.ts'
const q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!
const r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(Number(q.get('dpr') ?? 1)); r.setSize(innerWidth, innerHeight, false)
const [clay, asphalt, emblems] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/asphalt.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]), shared = { clay, asphalt, emblems }
const ground = await open(shared) as Required<Ground>, s = new Scene(), cam = new PerspectiveCamera(); setLight(ground.light); look.uLightMap.value = ground.baked; look.uField.value.set(...ground.field)
look.uPixel.value.set(1 / (innerWidth * r.getPixelRatio()), 1 / (innerHeight * r.getPixelRatio()))
const clubs = (q.get('clubs') ?? 'barcelona,realmadrid').split(','), kits = dress(clubs).map(colors), fine = Number(q.get('fine') ?? 1)
const troupe = createTroupe(ground.pieces, kits, shared, fine, 64), shades = createShades(72), marks = createMarks(40)
ground.dress(kits, false); s.add(ground.root, troupe.root, shades.mesh, marks.mesh)
const p = new Vector3(), actors: Actor[] = [], show = q.has('full') ? ground.cells.map((cell) => ({ kind: 'shirt', cell, seat: ((cell * 7 + (cell >> 3) * 3) % 5 < 3 ? 0 : 1) as Seat })) : ground.show
for (const o of show) { const a = actor('shirt', o.seat!, o.cell * 1.37 + 2); ground.at(o.cell, a.pos); a.yaw = Math.sin(o.cell * 7.7) * ground.pieces.careless; actors.push(a); shades.put(a.pos.x, a.pos.z, 0.27, 0, 0.15, 1, 0) }
if (!q.has('bare') && !q.has('full')) for (const c of [10, 13, 24, 41, 54]) { ground.at(c, p); marks.put(MARK.from, p.x, 0, p.z, 0.5, 1, c) }
troupe.draw(actors); shades.done(); marks.done(); fit(cam, ground.frame, innerWidth / innerHeight)
if (q.has('zoom')) { const [x, z, a] = q.get('zoom')!.split(',').map(Number); cam.fov = a; cam.lookAt(x, 0, z); cam.updateProjectionMatrix() }
// For run/play/squint.py: each piece on the screen, and the nearest empty square.
const px = (v: Vector3) => { const w = v.clone().project(cam); return [(w.x * 0.5 + 0.5) * innerWidth, (0.5 - w.y * 0.5) * innerHeight] }, free = ground.cells.filter((c) => !show.some((o) => o.cell === c)).map((c) => ground.at(c, new Vector3()))
cam.updateMatrixWorld(); Object.assign(window, { marks: show.map((o) => { const v = ground.at(o.cell, new Vector3()), b = [...free].sort((x, y) => x.distanceTo(v) - y.distanceTo(v))[0] ?? new Vector3(-4.5, 0, 0), [x, y] = px(v.clone().setY(0.1)), [bx, by] = px(b); return { seat: o.seat, x, y, r: 30, bx, by } }) })
r.render(s, cam); document.title = `${r.info.render.calls} calls, ${r.info.render.triangles} triangles`; requestAnimationFrame(() => requestAnimationFrame(() => { (window as any).ready = true }))
