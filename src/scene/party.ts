/**
 * The cup is lifted: it stands on the workshop table, goes up into a warm light with one quick turn, crumbs of clay fly
 * up in the colours of the club and stay on the table, and the cup turns slowly. With less motion it simply stands in
 * the light with the crumbs around it. The stage draws the workshop behind it.
 */
import { AddEquation, CustomBlending, Group, Mesh, OneFactor, PlaneGeometry, ShaderMaterial, Vector3, type BufferGeometry, type Object3D } from 'three'
import type { Level } from '../contract.ts'
import { clamp, easeInOut, held12 } from './clock.ts'
import { geometry } from './geometry.ts'
import type { Pieces, Shared } from './ground.ts'
import { colors } from './kit.ts'
import { ball, linear, type Look } from './mesh.ts'
import { cupPieces } from './pieces/cup.ts'
import type { Shades } from './quads.ts'
import { look, SHADE, type Light } from './shade.ts'
import { actor, createTroupe, type Actor } from './troupe.ts'

export type Party = {
  root: Object3D; focus: [number, number, number, number]
  /** The lamp of the workshop, warmer and narrower as the cup rises. */ light(base: Light): Light
  view(aspect: number): { position: Vector3; target: Vector3; angle: number }
  step(dt: number, calm: boolean): 'fast' | 'slow' | null; shade(s: Shades): void; dispose(): void
}
type Crumb = Actor & { speed: Vector3; from: number; spin: number; floor: number; done: boolean }

/** Where the cup stands: in front of the two discs of the title, where the table is empty. */
const HOME = { x: -0.3, z: 0.78, high: 0.62 }, CRUMBS = 110
/** A soft fan of light behind the cup. It adds light and has no edge. */
function beam(): Mesh<BufferGeometry, ShaderMaterial> {
  const m = new ShaderMaterial({
    uniforms: { ...look, uOn: { value: 0 }, uTurn: { value: 0 } }, transparent: true, depthWrite: false, toneMapped: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
#define FRAGMENT
varying vec2 vP; uniform float uOn, uTurn;
${SHADE}
void main() {
  float r = length(vP), a = atan(vP.y, vP.x), fade = smoothstep(1., .1, r);
  float rays = .62 + .38 * smoothstep(-.35, .8, sin(a * 9. + uTurn) + .45 * sin(a * 5. - uTurn * .7 + 1.));
  gl_FragColor = vec4(develop(vec3(1., .6, .26) * (fade * fade * rays * .42 + exp(-r * r * 14.) * .3) * uOn), 0.);
}`,
  })
  const o = new Mesh(new PlaneGeometry(2, 2), m); o.scale.set(3.9, 3.9, 1); o.position.set(HOME.x, 2, HOME.z - 1.5); o.renderOrder = 3; o.frustumCulled = false; return o
}

export function createParty(shared: Shared, club: string, level: Level, fine: number): Party {
  const kit = colors({ club, away: false }), cup = cupPieces(level), chips: Look[] = [{ c: kit.a, gloss: 0.5 }, { c: kit.a === kit.b ? kit.trim : kit.b, gloss: 0.5 }, { c: kit.trim, gloss: 0.5 }, { c: linear('#e9ab3c'), gloss: 0.9, metal: 1 }]
  const pieces: Pieces = { kinds: ['cup', ...chips.map((_, i) => `chip${i}`)], careless: 0, body: cup.body, model: (kind, seat, k, f) => (kind === 'cup' ? cup.model(kind, seat, k, f) : geometry(ball(0.085, 3, chips[Number(kind.slice(4))], 0.5), true)) }
  const troupe = createTroupe(pieces, [kit], shared, fine, CRUMBS), root = new Group(), rays = beam(); root.add(troupe.root, rays)
  const star = actor('cup', 0, 3.3); star.pos.set(HOME.x, 0, HOME.z)
  let time = 0, lift = 0, still = false, started = false
  // Crumbs leave from both sides of the cup, one after the other. The places are fixed, so that every cup is the same feast.
  const random = ((s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647 })(4711)
  const crumbs = Array.from({ length: CRUMBS }, (_, i): Crumb => { const c = actor(`chip${i % 7 === 6 ? 3 : i % 3}`, 0, i * 1.3) as Crumb, side = i % 2 ? 1 : -1, a = (random() - 0.5) * 2.4, go = 0.5 + random() * 2.3; return Object.assign(c, { speed: new Vector3(side * (0.35 + Math.cos(a) * go * 0.75), 5.2 + random() * 3.4, Math.sin(a) * go - 0.15), from: 0.95 + random() * 1.1, spin: 4 + random() * 9, floor: 0.045, done: false, shown: false, size: 0.7 + random() * 0.75 }) })
  const fall = (c: Crumb, t: number) => { // A throw that the air slows down.
    const slow = 1.5, k = (1 - Math.exp(-slow * t)) / slow, y = 1.5 + (c.speed.y + 5.2 / slow) * k - (5.2 / slow) * t, x = HOME.x + c.speed.x * (k * 1.5 + t * 0.12), z = HOME.z + c.speed.z * (k * 1.5 + t * 0.1)
    c.done = y <= c.floor; c.pos.set(x, Math.max(y, c.floor), z); c.shown = true; if (!c.done) { c.yaw = held12(t) * c.spin; c.lean = [held12(t) * c.spin * 0.8, c.seed] } else c.lean = [0, 0]
  }
  /** All crumbs at rest, away from the cup. */
  const settle = () => { for (const c of crumbs) { let t = 1; while (!c.done && t < 12) fall(c, (t += 0.05)); c.shown = true } }
  function pose(t: number) {
    // A bow before the jump, up with a turn, a little too high, then slowly around.
    const h = held12(t), bow = clamp(h / 0.45), up = clamp((h - 0.5) / 0.85), over = up + 0.16 * Math.sin(up * Math.PI) * up
    lift = easeInOut(clamp((t - 0.5) / 1)); star.pos.y = up > 0 ? HOME.high * over + (up === 1 ? 0.035 * Math.sin((t - 1.35) * 1.5) : 0) : 0
    star.flat = up > 0 ? 1 + 0.12 * Math.sin(Math.PI * up) : 1 - 0.14 * Math.sin(Math.PI * bow * 0.72); const round = Math.max(0, t - 1.6) * 0.5
    // It lingers while an emblem looks at the viewer, and passes the ears faster.
    star.yaw = Math.PI * 2 * easeInOut(up) + round - 0.38 * Math.sin(round * 2)
  }
  troupe.draw([star])
  return {
    root, focus: [HOME.x, HOME.z, 2.6, 8],
    light: (base) => { const k = lift, to = (a: number[], b: number[]) => a.map((x, i) => x + (b[i] - x) * k) as [number, number, number]; return { ...base, key: to(base.key, [-0.5, 0.72, 0.52]), keyColor: to(base.keyColor, [4.2, 3.15, 2]), sky: to(base.sky, [0.34, 0.36, 0.56]), rim: to(base.rim, [1.1, 0.78, 0.42]), grade: [base.grade[0], base.grade[1], base.grade[2] + 0.28 * k, base.grade[3] * (1 - 0.1 * k)] } },
    view(aspect) { const far = 11.7 * Math.max(1, 1.45 / aspect), a = (15 * Math.PI) / 180, target = new Vector3(HOME.x, 1.6, HOME.z); return { target, position: new Vector3(HOME.x, target.y + Math.sin(a) * far, HOME.z + Math.cos(a) * far), angle: 20 } },
    step(dt, calm) {
      if (calm) { if (!still) { still = true; lift = 1; star.pos.y = 0; star.flat = 1; star.yaw = 0.25; settle(); rays.material.uniforms.uOn.value = 0.8; troupe.draw([star, ...crumbs]) } return null }
      // The first picture takes longer than others. The clock waits for it.
      if (!started) started = true; else time += dt
      pose(time); let flying = false; for (const c of crumbs) { const t = time - c.from; if (t < 0) { flying = true; continue } if (!c.done) { fall(c, t); flying = true } }
      rays.material.uniforms.uOn.value = lift; rays.material.uniforms.uTurn.value = time * 0.25; troupe.draw([star, ...crumbs]); return flying || time < 2 ? 'fast' : 'slow'
    },
    shade(s) { s.put(star.pos.x, star.pos.z, 0.8, star.pos.y, 1.6, 1, 0.02); let n = 0; for (const c of crumbs) if (c.done && n++ < 60) s.put(c.pos.x, c.pos.z, 0.07 * c.size, 0, 0.05, 0.7, 0.02) },
    dispose() { troupe.dispose(); rays.geometry.dispose(); rays.material.dispose(); root.clear() },
  }
}
