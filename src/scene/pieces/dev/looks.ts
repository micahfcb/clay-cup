/** Cups and balls at their real size in the menus. ?show=cups|balls|big ?size=90 ?club= ?level= */
import { InstancedMesh, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { CLUBS } from '../../../clubs.ts'
import type { Ball, Level } from '../../../contract.ts'
import { loadTexture } from '../../assets.ts'
import type { Pieces } from '../../ground.ts'
import { colors } from '../../kit.ts'
import { STUDIO } from '../../picture.ts'
import { look, setLight } from '../../shade.ts'
import { actor, createTroupe } from '../../troupe.ts'
import { ballPieces } from '../balls.ts'
import { cupPieces } from '../cup.ts'
import { DataTexture } from 'three'
const q = new URLSearchParams(location.search), r = new WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true, alpha: true, preserveDrawingBuffer: true })
const [clay, asphalt, emblems] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/asphalt.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]), shared = { clay, asphalt, emblems }
const white = new DataTexture(new Uint8Array([255, 255, 128, 255]), 1, 1); white.needsUpdate = true
setLight(STUDIO); look.uLightMap.value = white; look.uField.value.set(-50, -50, 100, 100); look.uPixel.value.set(0, 0); look.uFocus.value.set(0, 0, 50, 99)
let count = 0
async function shoot(pieces: Pieces, club: string, size: number, pitch: number, yaw = 0) {
  const s = new Scene(), cam = new PerspectiveCamera(16, 1, 0.5, 60), t = createTroupe(pieces, [colors({ club, away: false })], shared, 1, 1), a = actor(pieces.kinds[0], 0, 3.3); a.yaw = yaw; t.draw([a]); s.add(t.root)
  const g = (t.root.children as InstancedMesh[]).find((m) => m.count)!.geometry; g.computeBoundingBox(); const { min, max } = g.boundingBox!, p = pitch * Math.PI / 180, wide = Math.max(max.x, -min.x, max.z, -min.z), half = (max.y - min.y) / 2, mid = (max.y + min.y) / 2, R = Math.max(wide, half * Math.cos(p) + wide * Math.sin(p) * 0.6) * 1.05, d = R / Math.sin(8 * Math.PI / 180)
  cam.position.set(0, mid + Math.sin(p) * d, Math.cos(p) * d); cam.lookAt(0, mid, 0); r.setSize(size, size, false); r.setClearColor(0, 0); r.render(s, cam); count = g.index!.count / 3; const i = new Image(); i.src = r.domElement.toDataURL(); await i.decode(); document.body.append(i); t.dispose()
}
const show = q.get('show') ?? 'cups', size = Number(q.get('size') ?? 90)
if (show === 'cups') for (const [i, c] of CLUBS.entries()) await shoot(cupPieces((i % 4 + 1) as Level), c.id, size, 14)
if (show === 'big') for (const [club, level, yaw] of [[q.get('club') ?? 'barcelona', 3, 0], ['liverpool', 1, 0.7]] as const) await shoot(cupPieces(level as Level), club, size, 14, yaw)
if (show === 'balls') for (const k of [size, 36]) for (const b of ['clay', 'sun', 'marble', 'night', 'candy', 'gold'] as Ball[]) { await shoot(ballPieces(b), 'barcelona', k, 40) }
document.title = `${count} triangles`; requestAnimationFrame(() => { (window as unknown as { ready: boolean }).ready = true })
