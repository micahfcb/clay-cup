/** Small pictures for the menus, drawn from the real models in the light of the scene. Transparent around the model. */
import { Color, Mesh as Model, PerspectiveCamera, Scene, Vector3, WebGLRenderTarget, type InstancedMesh, type Object3D, type Texture, type WebGLRenderer } from 'three'
import { CLUBS, club } from '../clubs.ts'
import type { Ball, Cell, Piece, Seat, Subject } from '../contract.ts'
import { EMBLEMS, emblemAt } from './emblems.ts'
import { geometry } from './geometry.ts'
import { loadGround, poseOf, type Ground, type Pieces, type Shared } from './ground.ts'
import { fit } from './camera.ts'
import { colors } from './kit.ts'
import { Mesh } from './mesh.ts'
import { arrow } from './help.ts'
import { ballPieces, cupPieces } from './looks.ts'
import { createMarks, createShades, MARK } from './quads.ts'
import { clay, look, setLight, type Light } from './shade.ts'
import { actor, createTroupe } from './troupe.ts'

/** The workshop lamp: warm from the left, soft blue from above. */
export const STUDIO: Light = { key: [-0.62, 0.66, 0.5], keyColor: [2.9, 2.15, 1.35], sky: [0.42, 0.54, 0.86], bounce: [0.45, 0.32, 0.25], front: [0.26, 0.25, 0.28], rim: [0.6, 0.55, 0.55], haze: [0.5, 0.5, 0.6], shadeTint: [0.95, 0.98, 1.08], lightTint: [1.04, 1, 0.95], grade: [1.1, 1.08, 0, 0.7] }

/** Keeps the light of the scene while another picture is made. */
export function keepLight(): () => void {
  const old = Object.entries(look).map(([, u]) => { const v = (u as { value: unknown }).value as { clone?: () => unknown } | null; return [u, v && typeof v === 'object' && 'clone' in v && !('isTexture' in v) ? v.clone!() : v] as const })
  return () => { for (const [u, v] of old) { const now = (u as { value: unknown }).value as { copy?: (x: unknown) => void } | null; if (now && typeof now === 'object' && 'copy' in now && !('isTexture' in now)) now.copy!(v); else (u as { value: unknown }).value = v } }
}

/** A round plaque of clay that carries an emblem, in the colours of its club. */
function plaque(name: string): Mesh {
  const c = CLUBS.find((x) => x.emblem === name) ?? CLUBS[0], k = colors({ club: c.id, away: false }), line: [number, number][] = [[0.94, 0], [1, 0.04], [1, 0.13], [0.96, 0.18], [0.9, 0.19], [0.86, 0.165], [0.84, 0.16], [0, 0.165]], n = line.length - 1
  return new Mesh().skin(64, n, (u, v) => { const t = Math.min(Math.max(v, 0), 1) * n, i = Math.min(Math.floor(t), n - 1), f = t - i, a = u * Math.PI * 2, r = (line[i][0] + (line[i + 1][0] - line[i][0]) * f) * 0.5 * (1 + 0.006 * Math.sin(a * 3) + 0.005 * Math.sin(a * 7)); return [Math.cos(a) * r, line[i][1] + (line[i + 1][1] - line[i][1]) * f, Math.sin(a) * r] },
    { seams: true, look: (_u, v) => ({ c: v * n < 4.8 ? k.mark : k.a, gloss: 0.5 }), part: (_u, v) => (v * n > 5.8 ? 1 : 0), uv: (_u, _v, p) => [p[0], p[2] + p[1]], em: (_u, _v, p, part) => (part ? emblemAt(name, 0.5 + p[0] / 0.84, 0.5 + p[2] / 0.84) : [0, 0]) })
}

export async function draw(renderer: WebGLRenderer, shared: Shared, white: Texture, subject: Subject, size: number, classic = false, ball?: Ball): Promise<string> {
  const scene = new Scene(), camera = new PerspectiveCamera(16, 1, 'board' in subject ? 2 : 0.5, 140), free: (() => void)[] = []; let cut: Vector3[] | null = null, /** Hidden in a second picture, so that heads may stick out over the far edge of the cut. */ alone: Object3D[] = [], light = STUDIO, baked = white, field: [number, number, number, number] = [-50, -50, 100, 100]
  const see = (r: number, mid: number, pitch: number) => { const d = r / Math.sin((8 * Math.PI) / 180), a = (pitch * Math.PI) / 180; camera.position.set(0, mid + Math.sin(a) * d, Math.cos(a) * d); camera.lookAt(0, mid, 0) }
  /** Moves the camera until the board and every head are in the picture, and fill it. */
  const whole = (h: number[], things: [Vector3, { radius: number; height: number }][]) => {
    const points = [[-h[0], 0, -h[1]], [h[0], 0, -h[1]], [h[0], -0.16, h[1]], [-h[0], -0.16, h[1]]].map((p) => new Vector3(...(p as [number, number, number]))); for (const [p, b] of things) for (const x of [-b.radius, b.radius]) points.push(new Vector3(p.x + x, p.y + b.height * 1.06, p.z - 0.1))
    const way = camera.getWorldDirection(new Vector3()), up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion), q = new Vector3(); let d = camera.position.length()
    for (let i = 0; i < 12; i++) { camera.updateMatrixWorld(); let low = 9, high = -9, side = 0; for (const p of points) { q.copy(p).project(camera); low = Math.min(low, q.y); high = Math.max(high, q.y); side = Math.max(side, Math.abs(q.x)) } const most = Math.max(side, (high - low) / 2) / 0.97; camera.position.addScaledVector(up, ((high + low) / 2) * d * Math.tan((8 * Math.PI) / 180)).addScaledVector(way, d * (1 - most)); d *= most }
  }
  /** A lesson: the camera goes to the cells that matter, with a clay arrow for the move. Filled to the edge. */
  const near = (g: Ground, all: Piece[], path: Cell[]) => {
    const s = g.standing, spot = (c: Cell) => { const v = g.at(c, new Vector3()); if (s) { v.y += s.up; v.z = s.z } return v }, stops = path.map(spot), high = (v: Vector3) => (s ? -v.y : v.z)
    const places = all.map((p) => { const v = poseOf(g, p, all, false).pos.clone(); if (s) v.y += s.up; return v }), box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }
    const wide = () => Math.max(box.x1 - box.x0, box.z1 - box.z0), take = (v: Vector3, most: number) => { const old = { ...box }; box.x0 = Math.min(box.x0, v.x); box.x1 = Math.max(box.x1, v.x); box.z0 = Math.min(box.z0, high(v)); box.z1 = Math.max(box.z1, high(v)); if (wide() > most) Object.assign(box, old) }
    for (const v of stops) take(v, Infinity)
    // Then the pieces, the nearest first, as long as they stay large enough to read.
    const from = stops.length ? new Vector3((box.x0 + box.x1) / 2, s ? -(box.z0 + box.z1) / 2 : 0, s ? 0 : (box.z0 + box.z1) / 2) : places.reduce((a, v) => a.add(v), new Vector3()).divideScalar(Math.max(places.length, 1)), far = (v: Vector3) => Math.hypot(v.x - from.x, high(v) - high(from))
    for (const v of places.sort((a, b) => far(a) - far(b))) if (!stops.length || far(v) < wide() / 2 + 1.5) take(v, 3.2)
    const r = Math.max((wide() + 1.3) / 2, 1.5), x = (box.x0 + box.x1) / 2, z = (box.z0 + box.z1) / 2, tall = Math.max(0, ...all.map((p) => g.pieces.body(p.kind).height)), pitch = ((s ? g.frame.pitch : 55) * Math.PI) / 180, d = (r + tall * 0.25) / Math.tan((8 * Math.PI) / 180), mid = s ? new Vector3(x, -z, s.z) : new Vector3(x, tall * 0.3, z)
    camera.position.set(x, mid.y + Math.sin(pitch) * d, mid.z + Math.cos(pitch) * d); camera.lookAt(mid); camera.updateMatrixWorld()
    if (!stops.length) return
    const marks = createMarks(2), goal = path[path.length - 1], at = stops[stops.length - 1], size = (g.spot?.(goal) ?? g.size) * 1.1; if (s) marks.put(MARK.to, at.x, at.y, at.z, size, 1, 0, true); else marks.put(MARK.to, at.x, g.pose ? Math.max(at.y, 0) : 0, at.z, size, 1); marks.done(); scene.add(marks.mesh); free.push(() => marks.dispose())
    if (stops.length < 2) return
    const hit = all.some((p) => p.cell === goal || stops.some((v, i) => i && poseOf(g, p, all, false).pos.distanceTo(v.clone().add(stops[i - 1]).divideScalar(2)) < 0.4)), m = clay({ kind: 'scenery', relief: shared.clay, rough: [0.8, 0.5] }), model = new Model(geometry(arrow(stops, hit, !!s, 1.5)), m); scene.add(model); free.push(() => { model.geometry.dispose(); m.dispose() })
  }
  if ('board' in subject) {
    const place = await loadGround(subject.board, classic), g = await place.open(shared); g.pieces = place.pieces
    // The start position names the seats that play. More sides would put pieces of one club on the home of another.
    const seats = subject.pieces ? subject.sides.length : 1 + Math.max(1, ...g.show.map((s) => s.seat ?? 0)), kits = subject.sides.slice(0, seats).map(colors), troupe = createTroupe(g.pieces, kits, shared, 0.6, 64, ball), shades = createShades(104), all: Piece[] = subject.pieces ?? g.show.map((s, i) => ({ id: i, ...s })); g.dress?.(kits, false)
    const actors = all.map((s) => { const o = poseOf(g, s, all, false), a = actor(s.kind, s.seat ?? g.owner?.(s) ?? 0, s.id * 1.37), b = g.pieces.body(s.kind); a.pos.copy(o.pos); a.yaw = o.yaw; a.lean = o.lean; a.size = o.size; const floor = g.under(o.pos.x, o.pos.z); if (!g.standing || o.pos.y < floor + 0.3) shades.put(a.pos.x, a.pos.z, (b.shade ?? b.radius) * o.size, a.pos.y - floor, b.height * o.size, 1, floor, b.box && [b.box[0] * o.size, b.box[1] * o.size, o.yaw]); return a })
    troupe.draw(actors); shades.done(); scene.add(g.root, troupe.root, shades.mesh); light = { ...g.light, grade: [g.light.grade[0], g.light.grade[1], 0, g.light.grade[3]] }; baked = g.baked; field = g.field; free.push(() => { troupe.dispose(); shades.dispose(); g.dispose() })
    if (subject.pieces) near(g, all, subject.arrow ?? []); else {
    const h = g.frame.half.map((x) => x + 0.05); if (g.outline) fit(camera, { ...g.frame, fill: 0.94, shift: 0 }, 1); else { const tall = Math.max(0, ...g.show.map((s) => g.pieces.body(s.kind).height)), extra = tall > 0.6 ? tall * 0.3 : 0; see(h[0] + extra, extra, 52); if (extra) alone = [g.root, shades.mesh]; whole(h, actors.map((a) => [a.pos, g.pieces.body(a.kind)])) } camera.updateMatrixWorld(); camera.updateProjectionMatrix()
    cut = (g.outline?.map(([x, y, z]) => [x, z, y]) ?? [[-h[0], -h[1], 0.03], [h[0], -h[1], 0.03], [h[0], h[1], 0.03], [h[0], h[1], -0.16], [-h[0], h[1], -0.16], [-h[0], h[1], 0.03]]).map(([x, z, y]) => new Vector3(x, y, z).project(camera))
    }
  } else {
    let pieces: Pieces, kind = 'plaque', side = { club: CLUBS[0].id, away: false }, seat: Seat = 0, r = 0.52, mid = 0.1, pitch = 72
    if ('emblem' in subject) { const name = EMBLEMS.includes(subject.emblem) ? subject.emblem : club(subject.emblem).emblem; side = { club: CLUBS.find((c) => c.emblem === name)!.id, away: false }; pieces = { kinds: [kind], careless: 0, body: () => ({ radius: 0.5, height: 0.2 }), model: () => geometry(plaque(name), true) } }
    else if ('trophy' in subject) { pieces = await cupPieces(subject.level ?? 1); kind = 'cup'; side = { club: subject.trophy, away: false }; pitch = 14 }
    else if ('ball' in subject) { pieces = await ballPieces(subject.ball); kind = 'ball'; pitch = 40 }
    else { pieces = (await loadGround(subject.game, classic)).pieces; ({ kind, side } = subject); seat = subject.seat ?? 0; const b = pieces.body(kind), tall = b.height + (kind === 'king' && subject.game === 'checkers' ? 0.34 : 0); r = Math.hypot(b.radius, tall / 2) * (kind === 'king' ? 0.94 : 1.04); mid = tall / 2; pitch = tall > b.radius * 2 ? 20 : 50 }
    const kits = Array.from({ length: seat + 1 }, () => colors(side)), troupe = createTroupe({ ...pieces, kinds: [kind] }, kits, shared, 1, 1), a = actor(kind, seat, 3.3); troupe.draw([a]); scene.add(troupe.root)
    // Framed by the real model, so that no crown and no base is cut.
    if (kind !== 'plaque') for (const m of troupe.root.children as InstancedMesh[]) if (m.count) { m.geometry.computeBoundingBox(); const { min, max } = m.geometry.boundingBox!, t = (pitch * Math.PI) / 180, wide = Math.max(max.x, -min.x, max.z, -min.z), half = (max.y - min.y) / 2; mid = (max.y + min.y) / 2; r = Math.max(wide, half * Math.cos(t) + wide * Math.sin(t)) * 1.07 }
    free.push(() => troupe.dispose()); see(r, mid, pitch)
  }
  const target = new WebGLRenderTarget(size, size, { samples: 4 }), back = keepLight(), old = renderer.getClearColor(new Color()), alpha = renderer.getClearAlpha()
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size; const pen = canvas.getContext('2d')!
  const shoot = () => { const data = new Uint8Array(size * size * 4); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, size, size, data); return data }, shots: Uint8Array[] = []
  try {
    setLight(light); look.uLightMap.value = baked; look.uField.value.set(...field); look.uPixel.value.set(0, 0); look.uFocus.value.set(0, 0, 50, 99); for (const f of look.uFlyer.value) f.w = 0
    renderer.setRenderTarget(target); renderer.setClearColor(0, 0); shots.push(shoot()); if (alone.length) { for (const o of alone) o.visible = false; shots.push(shoot()) }
  } finally { renderer.setRenderTarget(null); renderer.setClearColor(old, alpha); back(); target.dispose(); for (const f of free) f() }
  shots.forEach((data, n) => {
    const layer = n ? document.createElement('canvas') : canvas; layer.width = layer.height = size; const ink = layer.getContext('2d')!, image = ink.createImageData(size, size)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = ((size - 1 - y) * size + x) * 4, o = (y * size + x) * 4, a = data[i + 3]; for (let c = 0; c < 3; c++) image.data[o + c] = a ? Math.min(255, (data[i + c] * 255) / a) : 0; image.data[o + 3] = a }
    ink.putImageData(image, 0, 0); if (n) { pen.globalCompositeOperation = 'source-over'; pen.drawImage(layer, 0, 0) }
    else if (cut) { pen.globalCompositeOperation = 'destination-in'; pen.beginPath(); cut.forEach((p, i) => pen[i ? 'lineTo' : 'moveTo']((p.x * 0.5 + 0.5) * size, (0.5 - p.y * 0.5) * size)); pen.closePath(); pen.fill() }
  })
  return canvas.toDataURL('image/png')
}
