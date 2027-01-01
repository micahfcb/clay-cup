/** All twelve clubs as shirts, on a plain grass colour. ?fine=0.6 ?scale=pixels per square */
import { Mesh as Body, PerspectiveCamera, Scene, WebGLRenderer, DataTexture } from 'three'
import { CLUBS } from '../../../../clubs.ts'
import { loadTexture } from '../../../assets.ts'
import { geometry } from '../../../geometry.ts'
import { colors } from '../../../kit.ts'
import { STUDIO } from '../../../picture.ts'
import { clay, look, setLight } from '../../../shade.ts'
import { shirt } from '../shirt.ts'
const q = new URLSearchParams(location.search), fine = Number(q.get('fine') ?? 1), canvas = document.querySelector('canvas')!, r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight, false); r.setClearColor('#4d6f66')
const [relief, emblems] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]), white = new DataTexture(new Uint8Array([255, 255, 128, 255]), 1, 1); white.needsUpdate = true
setLight(STUDIO); look.uLightMap.value = white; look.uField.value.set(-50, -50, 100, 100); look.uFocus.value.set(0, 0, 50, 99); look.uPixel.value.set(0, 0)
const s = new Scene(), cols = 8, rows = 6, scale = Number(q.get('scale') ?? innerWidth / cols); let n = 0, triangles = 0
for (const c of CLUBS) for (const [seat, away] of [[0, false], [1, false], [0, true], [1, true]] as const) {
  const k = colors({ club: c.id, away }), g = geometry(shirt(seat, k, colors({ club: c.id === 'realmadrid' ? 'barcelona' : 'realmadrid', away: false }), fine), true); triangles = Math.max(triangles, g.index!.count / 3)
  const o = new Body(g, clay({ kind: 'scenery', relief, emblems, emblemColor: k.mark, rough: [1.5, 1.15] })); o.position.set((n % cols) - cols / 2 + 0.5, 0, Math.floor(n / cols) - rows / 2 + 0.5); s.add(o); n++
}
const cam = new PerspectiveCamera(11, innerWidth / innerHeight, 1, 200), d = innerWidth / scale / (innerWidth / innerHeight) / 2 / Math.tan((5.5 * Math.PI) / 180); cam.position.set(0, Math.sin(1) * d, Math.cos(1) * d); cam.lookAt(0, 0, 0)
r.render(s, cam); document.title = `${triangles} triangles each`; (window as any).ready = true
