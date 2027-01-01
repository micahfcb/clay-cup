/** ?fight: a crowded middle position. window.marks: every piece on the screen, for run/play/squint.py. */
/** One still play frame of chess, for judging the finish. ?clubs=a,b* (star: away kit) &fine=1|0.6 &dpr=2 &start &set=classic */
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import type { Seat } from '../../../../contract.ts'
import { loadTexture } from '../../../assets.ts'
import { fit } from '../../../camera.ts'
import { colors } from '../../../kit.ts'
import { createMarks, createShades, MARK } from '../../../quads.ts'
import { dress } from '../../../../ui/kits.ts'
import { look, setLight } from '../../../shade.ts'
import { actor, createTroupe, type Actor } from '../../../troupe.ts'
import { classic, open } from '../index.ts'

const q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!, r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(Number(q.get('dpr') ?? devicePixelRatio)); r.setSize(innerWidth, innerHeight, false)
const [clay, emblems] = await Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]), shared = { clay, asphalt: clay, emblems }, ground = await open(shared), pieces = q.get('set') === 'classic' ? await classic() : ground.pieces
const s = new Scene(), cam = new PerspectiveCamera(); setLight(ground.light); look.uLightMap.value = ground.baked; look.uField.value.set(...ground.field); look.uPixel.value.set(1 / (innerWidth * r.getPixelRatio()), 1 / (innerHeight * r.getPixelRatio()))
const ids = (q.get('clubs') ?? 'barcelona,realmadrid').split(','), sides = ids.some((c) => c.endsWith('*')) ? ids.map((c) => ({ club: c.replace('*', ''), away: c.endsWith('*') })) : dress(ids), kits = sides.map(colors), troupe = createTroupe(pieces, kits, shared, Number(q.get('fine') ?? 1), 12), shades = createShades(60), marks = createMarks(40)
s.add(ground.root, troupe.root, shades.mesh, marks.mesh)
// Seat 0 near the camera. Capitals: seat 0. The knight on c3 is lifted.
const START = ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'], PLAY = ['r..qk..r', 'ppp..ppp', '..n..n..', '..b.p...', '..B.P.b.', '..*..N..', 'PPPP.PPP', 'R.BQK..R'], FIGHT = ['r...k..r', 'pp..bppp', '..n.pn..', 'q..pN.B.', '.b.P.P..', '..N.P..P', 'PPQ...P.', 'R...KB.R'], KIND: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn', '*': 'knight' }
const actors: Actor[] = [], p = new Vector3(); let lifted = -1
for (const [z, row] of (q.has('start') ? START : q.has('fight') ? FIGHT : PLAY).entries()) for (const [x, c] of [...row].entries()) { if (c === '.') continue; const cell = z * 8 + x, seat: Seat = c === '*' || c < 'a' ? 0 : 1, a = actor(KIND[c.toLowerCase()], seat, cell * 1.37 + 2); ground.at(cell, a.pos); a.yaw = seat ? 0 : Math.PI; if (c === '*') { lifted = cell; a.pos.y = .62; a.lean = [-.12, .06] } actors.push(a) }
for (const a of actors) { const b = pieces.body(a.kind); shades.put(a.pos.x, a.pos.z, b.radius, a.pos.y, b.height, 1, 0); if (a.pos.y > .1) look.uFlyer.value[0].set(a.pos.x, a.pos.y + b.height / 2, a.pos.z, b.radius * 1.1) }
const mark = (k: number, cell: number) => { ground.at(cell, p); marks.put(k, p.x, 0, p.z, .5, 1) }
if (lifted >= 0) { for (const d of [-15, -17, -10, 10 - 16]) { const to = lifted + d, there = actors.some((a) => Math.abs(a.pos.x - ((to % 8) - 3.5)) < .1 && Math.abs(a.pos.z - ((to >> 3) - 3.5)) < .1); if (!there) mark(MARK.to, to) } mark(MARK.last, 2); mark(MARK.last, 26) ; const dent = ground.floors[0].uniforms.uDent.value; ground.at(lifted, p); dent[0].set(p.x, p.z, .34, 1); ground.at(26, p); dent[1].set(p.x, p.z, .34, .8) }
troupe.draw(actors); shades.done(); marks.done(); fit(cam, ground.frame, innerWidth / innerHeight); r.render(s, cam); document.title = `${r.info.render.calls} calls, ${r.info.render.triangles} triangles`
/* Where each piece is on the screen: the middle between its foot and its top, and the free board beside its base. */
{
  const px = (x: number, y: number, z: number) => { p.set(x, y, z).project(cam); return [(p.x * .5 + .5) * canvas.width, (.5 - p.y * .5) * canvas.height] }
  // A tall piece hides the square behind it, so a point of free board needs two free squares in front, and a piece with a tall one in front is read at its upper part.
  const tall = new Map(actors.map((a) => [Math.round(a.pos.x + 3.5) + Math.round(a.pos.z + 3.5) * 8, pieces.body(a.kind).height])), seen = (i: number) => !tall.has(i) && !tall.has(i + 8)
  ;(window as unknown as { marks: unknown }).marks = actors.map((a) => {
    const b = pieces.body(a.kind), cx = Math.round(a.pos.x + 3.5), cz = Math.round(a.pos.z + 3.5), low = px(a.pos.x, a.pos.y, a.pos.z + b.radius), top = px(a.pos.x, a.pos.y + b.height, a.pos.z), up = (tall.get(cx + cz * 8 + 8) ?? 0) > 1 ? 0.7 : 0.5
    const near = [...Array(64).keys()].filter((i) => seen(i) && ((i % 8) + (i >> 3)) % 2 === (cx + cz) % 2).sort((i, j) => Math.hypot((i % 8) - cx, (i >> 3) - cz) - Math.hypot((j % 8) - cx, (j >> 3) - cz))[0], [bx, by] = px((near % 8) - 3.5, 0, (near >> 3) - 3.4)
    return { seat: a.seat, kind: a.kind, x: low[0] + (top[0] - low[0]) * up, y: low[1] + (top[1] - low[1]) * up, r: 20, bx, by }
  })
}
requestAnimationFrame(() => requestAnimationFrame(() => { (window as unknown as { ready: boolean }).ready = true }))
