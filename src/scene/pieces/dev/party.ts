/** The lifted cup at chosen moments, without a stage. ?club= ?level= ?t=seconds ?calm */
import { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import type { Level } from '../../../contract.ts'
import { loadTexture } from '../../assets.ts'
import { createParty } from '../../party.ts'
import { createShades } from '../../quads.ts'
import { look, setLight } from '../../shade.ts'
import { createWorkshop } from '../../workshop.ts'
const q = new URLSearchParams(location.search), r = new WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight, false); look.uPixel.value.set(1 / innerWidth, 1 / innerHeight)
const [clay, asphalt, emblems] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/asphalt.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]), shared = { clay, asphalt, emblems }
const w = await createWorkshop(shared), p = createParty(shared, q.get('club') ?? 'barcelona', Number(q.get('level') ?? 3) as Level, Number(q.get('fine') ?? 1)), s = new Scene(), shades = createShades(104), cam = new PerspectiveCamera(); s.add(w.root, p.root, shades.mesh)
const end = Number(q.get('t') ?? 5); for (let t = 0; t <= end; t += 1 / 60) p.step(1 / 60, q.has('calm'))
setLight(p.light(w.light)); look.uLightMap.value = w.baked; look.uField.value.set(...w.field); look.uFocus.value.set(...p.focus); w.shade(shades); p.shade(shades); shades.done()
const v = p.view(innerWidth / innerHeight); cam.fov = v.angle; cam.aspect = innerWidth / innerHeight; cam.near = 0.5; cam.far = 90; cam.position.copy(v.position); cam.lookAt(v.target); cam.updateProjectionMatrix(); r.render(s, cam)
document.title = `${r.info.render.calls} calls, ${r.info.render.triangles} triangles`; requestAnimationFrame(() => { (window as unknown as { ready: boolean }).ready = true })
