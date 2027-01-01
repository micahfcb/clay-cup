/** One still play frame of chess, for judging the finish. ?clubs=a,b* (star: away kit) &fine=1|0.6 &dpr=2 &start &set=classic */
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import type { Seat } from '../../../../contract.ts'
import { loadTexture } from '../../../assets.ts'
import { fit } from '../../../camera.ts'
import { colors } from '../../../kit.ts'
import { createMarks, createShades, MARK } from '../../../quads.ts'
import { look, setLight } from '../../../shade.ts'
import { actor, createTroupe, type Actor } from '../../../troupe.ts'
import { classic, open } from '../index.ts'

const q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!, r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(Number(q.get('dpr') ?? devicePixelRatio)); r.setSize(innerWidth, innerHeight, false)
const [clay, emblems] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]), shared = { clay, asphalt: clay, emblems }, ground = await open(shared), pieces = q.get('set') === 'classic' ? await classic() : ground.pieces
const s = new Scene(), cam = new PerspectiveCamera(); setLight(ground.light); look.uLightMap.value = ground.baked; look.uField.value.set(...ground.field); look.uPixel.value.set(1 / (innerWidth * r.getPixelRatio()), 1 / (innerHeight * r.getPixelRatio()))
const kits = (q.get('clubs') ?? 'barcelona,realmadrid').split(',').map((c) => colors({ club: c.replace('*', ''), away: c.endsWith('*') })), troupe = createTroupe(pieces, kits, shared, Number(q.get('fine') ?? 1), 12), shades = createShades(60), marks = createMarks(40)
s.add(ground.root, troupe.root, shades.mesh, marks.mesh)
// Seat 0 near the camera. Capitals: seat 0. The knight on c3 is lifted.
const START = ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'], PLAY = ['r..qk..r', 'ppp..ppp', '..n..n..', '..b.p...', '..B.P.b.', '..*..N..', 'PPPP.PPP', 'R.BQK..R'], KIND: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn', '*': 'knight' }
const actors: Actor[] = [], p = new Vector3(); let lifted = -1
for (const [z, row] of (q.has('start') ? START : PLAY).entries()) for (const [x, c] of [...row].entries()) { if (c === '.') continue; const cell = z * 8 + x, seat: Seat = c === '*' || c < 'a' ? 0 : 1, a = actor(KIND[c.toLowerCase()], seat, cell * 1.37 + 2); ground.at(cell, a.pos); a.yaw = seat ? 0 : Math.PI; if (c === '*') { lifted = cell; a.pos.y = .62; a.lean = [-.12, .06] } actors.push(a) }
for (const a of actors) { const b = pieces.body(a.kind); shades.put(a.pos.x, a.pos.z, b.radius, a.pos.y, b.height, 1, 0); if (a.pos.y > .1) look.uFlyer.value[0].set(a.pos.x, a.pos.y + b.height / 2, a.pos.z, b.radius * 1.1) }
const mark = (k: number, cell: number) => { ground.at(cell, p); marks.put(k, p.x, 0, p.z, .5, 1) }
if (lifted >= 0) { for (const d of [-15, -17, -10, 10 - 16]) { const to = lifted + d, there = actors.some((a) => Math.abs(a.pos.x - ((to % 8) - 3.5)) < .1 && Math.abs(a.pos.z - ((to >> 3) - 3.5)) < .1); if (!there) mark(MARK.to, to) } mark(MARK.last, 2); mark(MARK.last, 26) ; const dent = ground.floors[0].uniforms.uDent.value; ground.at(lifted, p); dent[0].set(p.x, p.z, .34, 1); ground.at(26, p); dent[1].set(p.x, p.z, .34, .8) }
troupe.draw(actors); shades.done(); marks.done(); fit(cam, ground.frame, innerWidth / innerHeight); r.render(s, cam); document.title = `${r.info.render.calls} calls, ${r.info.render.triangles} triangles`
requestAnimationFrame(() => requestAnimationFrame(() => { (window as unknown as { ready: boolean }).ready = true }))
