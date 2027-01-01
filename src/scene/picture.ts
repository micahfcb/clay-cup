/** Small pictures for the menus, drawn from the real models in the light of the scene. Transparent around the model. */
import { Color, PerspectiveCamera, Scene, Vector3, WebGLRenderTarget, type Texture, type WebGLRenderer } from 'three'
import { CLUBS, club } from '../clubs.ts'
import type { Seat, Subject } from '../contract.ts'
import { EMBLEMS, emblemAt } from './emblems.ts'
import { geometry } from './geometry.ts'
import { GROUNDS, type Pieces, type Shared } from './ground.ts'
import { colors } from './kit.ts'
import { Mesh } from './mesh.ts'
import { createShades } from './quads.ts'
import { look, setLight, type Light } from './shade.ts'
import { actor, createTroupe } from './troupe.ts'

/** The workshop lamp: warm from the left, soft blue from above. */
export const STUDIO: Light = { key: [-0.62, 0.66, 0.5], keyColor: [2.9, 2.15, 1.35], sky: [0.42, 0.54, 0.86], bounce: [0.45, 0.32, 0.25], front: [0.26, 0.25, 0.28], rim: [0.6, 0.55, 0.55], haze: [0.5, 0.5, 0.6], shadeTint: [0.95, 0.98, 1.08], lightTint: [1.04, 1, 0.95], grade: [1.08, 1.05, 0, 0.8] }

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

export async function draw(renderer: WebGLRenderer, shared: Shared, white: Texture, subject: Subject, size: number): Promise<string> {
  const scene = new Scene(), camera = new PerspectiveCamera(16, 1, 0.5, 60), free: (() => void)[] = []; let cut: Vector3[] | null = null, light = STUDIO, baked = white, field: [number, number, number, number] = [-50, -50, 100, 100]
  const see = (r: number, mid: number, pitch: number) => { const d = r / Math.sin((8 * Math.PI) / 180), a = (pitch * Math.PI) / 180; camera.position.set(0, mid + Math.sin(a) * d, Math.cos(a) * d); camera.lookAt(0, mid, 0) }
  if ('board' in subject) {
    const load = GROUNDS[subject.board]; if (!load) throw new Error(`no ground for ${subject.board}`)
    const g = await (await load()).open(shared), troupe = createTroupe(g.pieces, subject.sides.map(colors), shared, 0.6, 32), shades = createShades(64), actors = g.show.map((s, i) => { const a = actor(s.kind, s.seat, i * 1.37); g.at(s.cell, a.pos); a.yaw = (g.pieces.facing && s.seat === 0 ? Math.PI : 0) + Math.sin(i * 7.7) * g.pieces.careless; const b = g.pieces.body(s.kind); shades.put(a.pos.x, a.pos.z, b.radius, a.pos.y, b.height, 1, 0); return a })
    troupe.draw(actors); shades.done(); scene.add(g.root, troupe.root, shades.mesh); light = { ...g.light, grade: [g.light.grade[0], g.light.grade[1], 0, g.light.grade[3]] }; baked = g.baked; field = g.field; free.push(() => { troupe.dispose(); shades.dispose(); g.dispose() })
    const h = g.frame.half.map((x) => x + 0.05); see(Math.hypot(...h) * 0.86, 0, 52); camera.updateMatrixWorld(); camera.updateProjectionMatrix()
    cut = [[-h[0], -h[1], 0.03], [h[0], -h[1], 0.03], [h[0], h[1], 0.03], [h[0], h[1], -0.16], [-h[0], h[1], -0.16], [-h[0], h[1], 0.03]].map(([x, z, y]) => new Vector3(x, y, z).project(camera))
  } else {
    let pieces: Pieces, kind = 'plaque', side = { club: CLUBS[0].id, away: false }, seat: Seat = 0, r = 0.52, mid = 0.1, pitch = 72
    if ('emblem' in subject) { const name = EMBLEMS.includes(subject.emblem) ? subject.emblem : club(subject.emblem).emblem; side = { club: CLUBS.find((c) => c.emblem === name)!.id, away: false }; pieces = { kinds: [kind], careless: 0, body: () => ({ radius: 0.5, height: 0.2 }), model: () => geometry(plaque(name), true) } }
    else { const load = GROUNDS[subject.game]; if (!load) throw new Error(`no pieces for ${subject.game}`); pieces = (await load()).pieces; ({ kind, side } = subject); seat = subject.seat ?? 0; const b = pieces.body(kind), tall = b.height + (kind === 'king' && subject.game === 'checkers' ? 0.34 : 0); r = Math.hypot(b.radius, tall / 2) * 1.04; mid = tall / 2; pitch = tall > b.radius * 2 ? 20 : 50 }
    const kits = Array.from({ length: seat + 1 }, () => colors(side)), troupe = createTroupe({ ...pieces, kinds: [kind] }, kits, shared, 1, 1), a = actor(kind, seat, 3.3); troupe.draw([a]); scene.add(troupe.root); free.push(() => troupe.dispose()); see(r, mid, pitch)
  }
  const target = new WebGLRenderTarget(size, size, { samples: 4 }), back = keepLight(), old = renderer.getClearColor(new Color()), alpha = renderer.getClearAlpha(), data = new Uint8Array(size * size * 4)
  try {
    setLight(light); look.uLightMap.value = baked; look.uField.value.set(...field); look.uPixel.value.set(0, 0); look.uFocus.value.set(0, 0, 50, 99); for (const f of look.uFlyer.value) f.w = 0
    renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, size, size, data)
  } finally { renderer.setRenderTarget(null); renderer.setClearColor(old, alpha); back(); target.dispose(); for (const f of free) f() }
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size; const pen = canvas.getContext('2d')!, image = pen.createImageData(size, size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = ((size - 1 - y) * size + x) * 4, o = (y * size + x) * 4, a = data[i + 3]; for (let c = 0; c < 3; c++) image.data[o + c] = a ? Math.min(255, (data[i + c] * 255) / a) : 0; image.data[o + 3] = a }
  pen.putImageData(image, 0, 0)
  if (cut) { pen.globalCompositeOperation = 'destination-in'; pen.beginPath(); cut.forEach((p, i) => pen[i ? 'lineTo' : 'moveTo']((p.x * 0.5 + 0.5) * size, (0.5 - p.y * 0.5) * size)); pen.closePath(); pen.fill() }
  return canvas.toDataURL('image/png')
}
