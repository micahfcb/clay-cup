/** Pieces of any ground in rows, as in play. ?game=ludo&kinds=runner,dice1&clubs=a,b,c,d&px=150&pitch=60&turn=0&fine=1 */
import { BufferAttribute, DataTexture, Mesh, PerspectiveCamera, PlaneGeometry, RGBAFormat, Scene, WebGLRenderer } from 'three'
import type { Seat } from '../../../../contract.ts'
import { loadTexture } from '../../../assets.ts'
import type { Pieces } from '../../../ground.ts'
import { colors } from '../../../kit.ts'
import { STUDIO } from '../../../picture.ts'
import { createShades } from '../../../quads.ts'
import { clay, look, setLight } from '../../../shade.ts'
import { actor, createTroupe, type Actor } from '../../../troupe.ts'
const q = new URLSearchParams(location.search), game = q.get('game') ?? 'ludo', canvas = document.querySelector('canvas')!
const all = import.meta.glob<{ pieces: Pieces }>('../../*/pieces.ts')
const r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(devicePixelRatio); r.setSize(innerWidth, innerHeight, false)
const [relief, asphalt, emblems, { pieces }] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/asphalt.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp'), (all[`../../${game}/pieces.ts`] ?? all['../pieces.ts'])()])
const white = new DataTexture(new Uint8Array([255, 255, 128, 255]), 1, 1, RGBAFormat); white.needsUpdate = true
setLight({ ...STUDIO, key: [0.62, 0.62, -0.4] }); look.uLightMap.value = white; look.uField.value.set(-50, -50, 100, 100); look.uFocus.value.set(0, 0, 50, 60); look.uPixel.value.set(0, 0)
const s = new Scene(), shades = createShades(64), clubs = (q.get('clubs') ?? 'barcelona,realmadrid,dortmund,liverpool').split(','), fine = Number(q.get('fine') ?? 1), kinds = (q.get('kinds') ?? pieces.kinds[0]).split(',')
const troupe = createTroupe({ ...pieces, kinds }, clubs.map((c) => colors({ club: c.replace('*', ''), away: c.includes('*') })), { clay: relief, asphalt, emblems }, fine, 64), list: Actor[] = [], turns = (q.get('turn') ?? '0').split(',').map(Number), gap = Number(q.get('gap') ?? 1)
clubs.forEach((_, seat) => turns.forEach((t, k) => kinds.forEach((kind, i) => { const a = actor(kind, seat as Seat, seat * 3.1 + i); a.pos.set((k * kinds.length + i - (turns.length * kinds.length - 1) / 2) * gap, 0, (seat - (clubs.length - 1) / 2) * gap * 1.2); a.yaw = (t * Math.PI) / 180; list.push(a); const b = pieces.body(kind); shades.put(a.pos.x, a.pos.z, b.radius, 0, b.height, 1, 0, b.box && [...b.box, a.yaw]) })))
{ const g = new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), n = g.getAttribute('position').count, col = new Float32Array(n * 3), surf = new Float32Array(n * 4); const c = (q.get('floor') ?? '.3,.2,.1').split(',').map(Number); for (let i = 0; i < n; i++) { col.set(c, i * 3); surf.set([1, 1, 0.2, 0], i * 4) } g.setAttribute('color', new BufferAttribute(col, 3)); g.setAttribute('aSurf', new BufferAttribute(surf, 4)); s.add(new Mesh(g, clay({ kind: 'scenery', relief, rough: [0, 0] }))) }
shades.done(); troupe.draw(list); s.add(shades.mesh, troupe.root)
const cam = new PerspectiveCamera(11, innerWidth / innerHeight, 1, 300), pitch = (Number(q.get('pitch') ?? 60) * Math.PI) / 180, d = innerHeight / Number(q.get('px') ?? 150) / 2 / Math.tan((cam.fov * Math.PI) / 360)
cam.position.set(0, 0.35 + Math.sin(pitch) * d, Math.cos(pitch) * d); cam.lookAt(0, 0.35, 0); r.render(s, cam); document.title = `${r.info.render.calls} calls, ${r.info.render.triangles} triangles, ${list.length} pieces`
requestAnimationFrame(() => requestAnimationFrame(() => Object.assign(window, { ready: true })))
