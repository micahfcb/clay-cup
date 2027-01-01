/** The cover of the listing, art/listing/cover.jpg: a lifted clay cup and pieces of four games, in the light of the celebration. Take a picture of the page at 1600x900. */
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import type { GameId, Seat } from '../../contract.ts'
import { loadTexture } from '../assets.ts'
import { loadGround } from '../ground.ts'
import { colors } from '../kit.ts'
import { createParty } from '../party.ts'
import { createShades } from '../quads.ts'
import { look, setLight } from '../shade.ts'
import { actor, createTroupe } from '../troupe.ts'
import { createWorkshop } from '../workshop.ts'

/** The calm part of the table. The party stands at x -0.3 by itself. */
const MID = -8.9, SHIFT = MID + 0.3
/** Game, kind, seat, place beside the cup, turn, size. Blue stands on the left, white on the right. */
const PIECES: [GameId, string, Seat, [number, number, number], number, number?][] = [
  ['chess', 'king', 0, [-2.2, 0, 0.75], 0.3], ['chess', 'knight', 0, [-3.15, 0, -0.35], 0.55], ['checkers', 'king', 0, [-1.55, 0, 2.05], 0.2], ['ludo', 'runner', 0, [-2.75, 0, 1.95], 0.3],
  ['chess', 'queen', 1, [2.3, 0, 0.7], -0.3], ['chess', 'knight', 1, [3.5, 0, 0.35], -0.55], ['checkers', 'man', 1, [1.55, 0, 2.05], 0.1], ['checkers', 'man', 1, [1.58, 0.33, 2.03], 0.5], ['ludo', 'runner', 1, [2.75, 0, 1.95], -0.3],
  ['ludo', 'dice5', 0, [0.1, 0, 2.25], 0.45, 0.72],
]
const canvas = document.querySelector('canvas')!, r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(2); r.setSize(innerWidth, innerHeight, false)
const [clay, asphalt, emblems] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/asphalt.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]), shared = { clay, asphalt, emblems }
const scene = new Scene(), table = await createWorkshop(shared), party = createParty(shared, 'barcelona', 3, 1), shades = createShades(104), kits = ['barcelona', 'realmadrid'].map((club) => colors({ club, away: false }))
party.root.position.x = SHIFT; scene.add(table.root, party.root, shades.mesh)
for (let t = 0; t < 2.15; t += 1 / 60) party.step(1 / 60, false)
party.shade({ ...shades, put: (x, ...rest) => shades.put(x + SHIFT, ...rest) })
for (const game of new Set(PIECES.map((p) => p[0]))) {
  const { pieces } = await loadGround(game, false), troupe = createTroupe(pieces, kits, shared, 1, 8); scene.add(troupe.root)
  troupe.draw(PIECES.filter((p) => p[0] === game).map(([, kind, seat, [x, y, z], yaw, size], i) => { const a = actor(kind, seat, i * 2.1 + 1), b = pieces.body(kind); a.pos.set(MID + x, y + 0.02, z); a.yaw = yaw; a.size = size ?? 1; a.dim = 2; if (!y) shades.put(a.pos.x, z, (b.shade ?? b.radius) * a.size, 0, b.height * a.size, 1, 0.03); return a }))
}
shades.done(); const light = party.light(table.light); setLight({ ...light, grade: [light.grade[0], light.grade[1], light.grade[2], light.grade[3] * 0.9] }); look.uLightMap.value = table.baked; look.uField.value.set(...table.field); look.uFocus.value.set(MID, 1, 4.5, 9); look.uPixel.value.set(1 / (innerWidth * 2), 1 / (innerHeight * 2))
const far = 13.2, tilt = (17 * Math.PI) / 180, camera = new PerspectiveCamera(20, innerWidth / innerHeight, 0.5, 90); camera.position.set(MID, 1.42 + Math.sin(tilt) * far, 0.78 + Math.cos(tilt) * far); camera.lookAt(new Vector3(MID, 1.42, 0.78))
r.render(scene, camera); requestAnimationFrame(() => requestAnimationFrame(() => Object.assign(window, { ready: true })))
