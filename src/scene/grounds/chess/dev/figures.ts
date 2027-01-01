/**
 * All figures in two rows, seen as in play. Far row: seat 1 from the front. Near row: seat 0 from behind.
 * ?mode=color|gray|outline &set=players|classic &clubs=a,b &fine=1|0.5 &pitch=57 &turn=degrees &only=king &zoom=1
 */
import { Color, DataTexture, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, WebGLRenderer } from 'three'
import type { Seat } from '../../../../contract.ts'
import { loadTexture } from '../../../assets.ts'
import { colors, type Colors } from '../../../kit.ts'
import { createShades } from '../../../quads.ts'
import { clay, look, setLight } from '../../../shade.ts'
import { light } from '../light.ts'
import { KINDS, openPieces, type PieceSet } from '../pieces.ts'

const q = new URLSearchParams(location.search), mode = q.get('mode') ?? 'color', canvas = document.querySelector('canvas')!, fine = Number(q.get('fine') ?? 1), only = q.get('only'), list = only ? only.split(',') : KINDS
const r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(Number(q.get('dpr') ?? 1)); r.setSize(innerWidth, innerHeight, false)
const [relief, emblems, pieces] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp'), openPieces((q.get('set') ?? 'players') as PieceSet)])
const white = new DataTexture(new Uint8Array([255, 255, 128, 255]), 1, 1, RGBAFormat); white.needsUpdate = true
setLight(light); look.uLightMap.value = white; look.uField.value.set(-50, -50, 100, 100); look.uFocus.value.set(0, 0, 50, 60); look.uPixel.value.set(0, 0)
const s = new Scene(), shades = createShades(20), clubs = (q.get('clubs') ?? 'barcelona,realmadrid').split(','), gray: Partial<Colors> = { a: [.45, .43, .4], b: [.45, .43, .4], trim: [.45, .43, .4], mark: [.45, .43, .4], band: [.45, .43, .4], sign: [.45, .43, .4] }
s.background = new Color(mode === 'outline' ? 0xffffff : 0x6c8a3c).convertLinearToSRGB()
const gapX = 1.15, gapZ = Number(q.get('gap') ?? 1.9); let triangles = 0
for (const seat of [0, 1] as Seat[]) {
  const club = clubs[seat].split('*'), real = colors({ club: club[0], away: club.length > 1 }), kit = mode === 'gray' ? { ...real, ...gray } as Colors : real
  const material = mode === 'outline' ? new MeshBasicMaterial({ color: 0 }) : clay({ kind: 'piece', relief, emblems, emblemColor: kit.mark, rough: [1.5, 1.15] })
  list.forEach((kind, i) => {
    const g = pieces.model(kind, seat, kit, fine); if (mode === 'gray') { const c = g.getAttribute('color'); for (let k = 0; k < c.count; k++) c.setXYZ(k, .45, .43, .4) }
    triangles += g.getIndex()!.count / 3; g.setAttribute('aSelf', new InstancedBufferAttribute(new Float32Array([i * .31 % 1, i * .57 % 1, 0, 1]), 4))
    const m = new InstancedMesh(g, material, 1), x = (i - (list.length - 1) / 2) * gapX, z = (seat ? -.5 : .5) * gapZ
    m.setMatrixAt(0, new Matrix4().makeRotationY((seat ? Math.PI : 0) + Number(q.get('turn') ?? 0) * Math.PI / 180).setPosition(x, 0, z)); m.frustumCulled = false; s.add(m); const b = pieces.body(kind); shades.put(x, z, b.radius, 0, b.height, 1, 0)
  })
}
if (mode !== 'outline') { const g = new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), n = g.getAttribute('position').count; g.setAttribute('color', new InstancedBufferAttribute(new Float32Array(n * 3).map((_, i) => [.2, .3, .08][i % 3]), 3)); g.deleteAttribute('color'); const col = new Float32Array(n * 3), surf = new Float32Array(n * 4); for (let i = 0; i < n; i++) { col.set([.17, .27, .07], i * 3); surf.set([1, 1, .2, 0], i * 4) } g.setAttribute('color', new (Object.getPrototypeOf(InstancedBufferAttribute))(col, 3)); g.setAttribute('aSurf', new (Object.getPrototypeOf(InstancedBufferAttribute))(surf, 4)); s.add(new Mesh(g, clay({ kind: 'scenery', relief, rough: [0, 0] }) as ShaderMaterial)); shades.done(); s.add(shades.mesh) }
const cam = new PerspectiveCamera(11, innerWidth / innerHeight, 1, 200), pitch = Number(q.get('pitch') ?? 57) * Math.PI / 180, px = Number(q.get('px') ?? 150), d = innerHeight / px / 2 / Math.tan(cam.fov * Math.PI / 360), ty = Number(q.get('ty') ?? .35)
cam.position.set(0, ty + Math.sin(pitch) * d, Math.cos(pitch) * d); cam.lookAt(0, ty, 0); r.render(s, cam); document.title = `${Math.round(triangles)} triangles`
requestAnimationFrame(() => requestAnimationFrame(() => { (window as unknown as { ready: boolean }).ready = true }))
