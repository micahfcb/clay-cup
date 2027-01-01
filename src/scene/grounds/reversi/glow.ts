/** Light that shines by itself: warm window panes, flames in lanterns, and the soft air around them, and snow that falls beside the board. One mesh, one draw. */
import { AddEquation, BufferGeometry, CustomBlending, Float32BufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three'
import { look, SHADE } from '../../shade.ts'
import { SNOW } from './layout.ts'

type Quad = { mid: [number, number, number]; half: [number, number]; kind: number; up: [number, number, number] }
/** kind 0: a pane, 1: the soft light around a lamp, 2: warm light in front of a window. */
export function glow(): Mesh<BufferGeometry, ShaderMaterial> {
  const quads: Quad[] = [], lean: [number, number, number] = [0, 0.54, -0.84]
  for (const [x, a, y, b] of SNOW.panes) quads.push({ mid: [x, y, SNOW.house.front + 0.03], half: [a, b], kind: 0, up: [0, 1, 0] }, { mid: [x, y, SNOW.house.front + 0.24], half: [a * 2.3, b * 2.2], kind: 1, up: [0, 1, 0] })
  for (const [x, y, z] of SNOW.lanterns) quads.push({ mid: [x, y - 0.12, z + 0.16], half: [0.5, 0.5], kind: 2, up: lean })
  const pos: number[] = [], at: number[] = [], idx: number[] = []
  quads.forEach((q, i) => { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(q.mid[0] + u * q.half[0], q.mid[1] + v * q.half[1] * q.up[1], q.mid[2] + v * q.half[1] * q.up[2]); at.push(u, v, q.kind, i * 1.7) } const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3) })
  // Flakes: x, where its fall begins, z. Never over the board, so that nothing moves in front of the pieces.
  for (let i = 0, n = 0; n < 54; i++) { const x = ((i * 0.618034) % 1) * 18 - 9, z = ((i * 0.754878) % 1) * 11 - 6.5; if (Math.abs(x) < 4.6 && z > -5.6) continue; n++; const o = pos.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, (i * 0.38197) % 1, z); at.push(u, v, 3, i * 2.4) } idx.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('aAt', new Float32BufferAttribute(at, 4)); g.setIndex(idx)
  const material = new ShaderMaterial({
    uniforms: { ...look }, transparent: true, depthWrite: false, toneMapped: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `attribute vec4 aAt; varying vec4 vA; uniform float uTime;
void main() {
  vA = aAt; vec4 p = vec4(position, 1.); vec2 wide = vec2(0.);
  if (aAt.z > 2.5) { float t = uTime * .11 + aAt.w, fall = fract(position.y - uTime * (.075 + .03 * fract(aAt.w))); p.y = fall * 4.2; p.x += .28 * sin(t * 5.); p.z += .2 * cos(t * 4.); wide = aAt.xy * (.026 + .014 * fract(aAt.w * 1.7)) * step(.001, uTime); }
  p = modelViewMatrix * p; p.xy += wide; gl_Position = projectionMatrix * p;
}`,
    fragmentShader: /* glsl */ `
#define FRAGMENT
varying vec4 vA;
${SHADE}
void main() {
  float r = length(vA.xy), air = pow(max(1. - r, 0.), 2.2); vec3 c; float a = 0.;
  // A lit room: brighter below the lamp, with the shade of a curtain at the sides.
  if (vA.z < .5) { float lamp = exp(-dot((vA.xy - vec2(.1, .25)) * vec2(1., 1.3), (vA.xy - vec2(.1, .25)) * vec2(1., 1.3)) * 1.4); c = mix(vec3(1.25, .42, .1), vec3(2.6, 1.55, .62), lamp) * (1. - .45 * smoothstep(.62, .78, abs(vA.x) + .05 * sin(vA.y * 9.))); a = 1.; }
  else if (vA.z < 1.5) c = vec3(.16, .075, .022) * air;
  else if (vA.z > 2.5) { a = smoothstep(1., .55, r) * .9; c = vec3(1.1, 1.2, 1.4) * a; }
  else c = vec3(.5, .24, .07) * air + vec3(2.4, 1.5, .6) * exp(-r * r * 90.);
  gl_FragColor = vec4(develop(c), a);
}`,
  })
  const m = new Mesh(g, material); m.renderOrder = 2; m.frustumCulled = false; m.matrixAutoUpdate = false
  return m
}
