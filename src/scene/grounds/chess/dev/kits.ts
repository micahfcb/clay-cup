/** One kind of piece in every kit. Columns: the twelve clubs. Rows: seat 1 home and away from the front, seat 0 home and away from behind. ?kind=bishop &set=classic &fine=0.5 &px=100 */
import { Color, DataTexture, InstancedBufferAttribute, InstancedMesh, Matrix4, PerspectiveCamera, RGBAFormat, Scene, WebGLRenderer } from 'three'
import { CLUBS } from '../../../../clubs.ts'
import type { Seat } from '../../../../contract.ts'
import { loadTexture } from '../../../assets.ts'
import { colors } from '../../../kit.ts'
import { clay, look, setLight } from '../../../shade.ts'
import { light } from '../light.ts'
import { classic, players } from '../pieces.ts'

const q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!, kind = q.get('kind') ?? 'bishop', fine = Number(q.get('fine') ?? 1)
const r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(Number(q.get('dpr') ?? 1)); r.setSize(innerWidth, innerHeight, false)
const [relief, emblems, pieces] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp'), q.get('set') === 'classic' ? classic() : players])
const white = new DataTexture(new Uint8Array([255, 255, 128, 255]), 1, 1, RGBAFormat); white.needsUpdate = true
setLight(light); look.uLightMap.value = white; look.uField.value.set(-50, -50, 100, 100); look.uFocus.value.set(0, 0, 50, 60); look.uPixel.value.set(0, 0)
const s = new Scene(); s.background = new Color(0x6c8a3c)
for (let row = 0; row < 4; row++) CLUBS.forEach((c, i) => {
  const seat: Seat = row < 2 ? 1 : 0, kit = colors({ club: c.id, away: row % 2 === 1 }), g = pieces.model(kind, seat, kit, fine)
  g.setAttribute('aSelf', new InstancedBufferAttribute(new Float32Array([(i * .31) % 1, (i * .57) % 1, 0, 1]), 4))
  const m = new InstancedMesh(g, clay({ kind: 'piece', relief, emblems, emblemColor: kit.mark, rough: [1.5, 1.15] }), 1)
  m.setMatrixAt(0, new Matrix4().makeRotationY(seat ? 0 : Math.PI).setPosition((i - 5.5) * 1.05, 0, (row - 1.5) * 1.85)); m.frustumCulled = false; s.add(m)
})
const cam = new PerspectiveCamera(11, innerWidth / innerHeight, 1, 200), pitch = 57 * Math.PI / 180, d = innerHeight / Number(q.get('px') ?? 100) / 2 / Math.tan(cam.fov * Math.PI / 360)
cam.position.set(0, .4 + Math.sin(pitch) * d, Math.cos(pitch) * d); cam.lookAt(0, .4, 0); r.render(s, cam)
requestAnimationFrame(() => requestAnimationFrame(() => { (window as unknown as { ready: boolean }).ready = true }))
