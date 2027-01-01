/** Flat pictures on the board: the shade of the pieces, and the marks for targets, hints and warnings. One draw call each. */
import { AddEquation, BufferAttribute, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SrcColorFactor, ZeroFactor } from 'three'
import { look, SHADE } from './shade.ts'

function quads(most: number, names: string[]) {
  const g = new InstancedBufferGeometry(), data = names.map((n) => { const a = new InstancedBufferAttribute(new Float32Array(most * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(n, a); return a })
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.instanceCount = 0
  return { g, data }
}

/* ---------- Shade ---------- */
const SHADE_VERTEX = /* glsl */ `${SHADE}
attribute vec4 aAt, aHow, aBox; varying vec2 vP, vA, vB; varying vec4 vHow, vBox; varying float vR, vHigh;
void main() {
  // aBox: half width, half depth, sine and cosine of the turn. Width 0 is a round piece.
  vBox = aBox;
  // aAt: x, height above the floor below it, z, radius. aHow: height of the body, strength, height of the floor, free.
  // A low sun would lay long shade over other cells and hide who stands there. So shade on the board is never longer than half of the piece.
  vec2 way = -uKey.xz / uKey.y; way *= min(1., .5 / max(length(way), 1e-3)); vA = way * aAt.y; vB = way * (aAt.y + aHow.x); vR = aAt.w; vHigh = aAt.y; vHow = aHow;
  vec2 low = min(vec2(0.), vB) - vR * 1.45 - .1 - vHigh * .2, high = max(vec2(0.), vB) + vR * 1.45 + .1 + vHigh * .2;
  vP = mix(low, high, position.xz * .5 + .5); gl_Position = projectionMatrix * viewMatrix * vec4(aAt.x + vP.x, aHow.z + .014, aAt.z + vP.y, 1.);
}`
const SHADE_FRAGMENT = /* glsl */ `
#define FRAGMENT
${SHADE}
uniform sampler2D uLightMap; uniform mat4 viewMatrixInverse; varying vec2 vP, vA, vB; varying vec4 vHow, vBox; varying float vR, vHigh; varying vec2 vAt;
/** Distance to the outline of the piece around the middle. */
float outline(vec2 p) {
  if (vBox.x <= 0.) return length(p) - vR;
  vec2 q = abs(vec2(p.x * vBox.w - p.y * vBox.z, p.x * vBox.z + p.y * vBox.w)) - vBox.xy + .07; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .07;
}
void main() {
  vec2 ab = vB - vA; float t = clamp(dot(vP - vA, ab) / max(dot(ab, ab), 1e-5), 0., 1.), d = outline(vP - vA - ab * t), soft = .018 + .075 * (vHigh + t * vHow.x);
  float sun = smoothstep(soft, -soft, d) * vHow.y;
  // Close to the base the sky is hidden too. This part stays in the shade of the fence.
  float c = outline(vP), wide = .1 + vHigh * .7, sky = (.78 * smoothstep(wide, -wide * .6, c) + .2 * smoothstep((vBox.x > 0. ? vBox.x : vR) * .95, 0., c)) * vHow.y / (1. + vHigh * 2.2);
  if (sun + sky < .004) discard;
  vec2 baked = texture2D(uLightMap, vAt).rg; vec3 key = uKeyColor * uKey.y * baked.r * passing(vec3(vAt.x * uField.z + uField.x, 0., vAt.y * uField.w + uField.y)), air = uSky * baked.g + uFront * .8;
  // The same develop step as the floor, with a middle clay in place of its colour.
  vec3 before = develop(vec3(.4, .3, .2) * (key + air)), after = develop(vec3(.4, .3, .2) * (key * (1. - sun) + air * (1. - min(sky, .92))));
  gl_FragColor = vec4(after / max(before, .003), 1.);
}`
export type Shades = { mesh: Mesh; clear(): void; /** high: how far the base is above the floor. */ put(x: number, z: number, radius: number, high: number, tall: number, power: number, floor: number, /** Half width, half depth, turn. */ box?: [number, number, number]): void; done(): void; dispose(): void }
export function createShades(most: number): Shades {
  const { g, data: [at, how, boxes] } = quads(most, ['aAt', 'aHow', 'aBox']); let n = 0
  const m = new ShaderMaterial({
    vertexShader: SHADE_VERTEX.replace('void main() {', 'varying vec2 vAt;\nvoid main() {').replace('gl_Position', 'vAt = (vec2(aAt.x, aAt.z) + vP - uField.xy) / uField.zw; gl_Position'), fragmentShader: SHADE_FRAGMENT.replace('uniform mat4 viewMatrixInverse; ', ''), uniforms: { ...look }, toneMapped: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: SrcColorFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  })
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1
  return {
    mesh, clear() { n = 0 },
    put(x, z, r, high, tall, power, floor, box) { if (n >= most || power <= 0) return; if (box) { r = Math.hypot(box[0], box[1]); boxes.setXYZW(n, box[0], box[1], Math.sin(box[2]), Math.cos(box[2])) } else boxes.setXYZW(n, 0, 0, 0, 1); at.setXYZW(n, x, Math.max(high, 0), z, r); how.setXYZW(n++, tall, power, floor, 0) },
    done() { g.instanceCount = n; mesh.visible = n > 0; at.needsUpdate = how.needsUpdate = boxes.needsUpdate = true }, dispose() { g.dispose(); m.dispose() },
  }
}

/* ---------- Marks ---------- */
/** to: go here. take: go here and capture. from: this piece can move. last: the last move. warn: in danger. hint, see: shown by help. win: the line that won. */
export const MARK = { to: 0, take: 1, from: 2, last: 3, warn: 4, hint: 5, see: 6, win: 7 }
const MARK_VERTEX = /* glsl */ `${SHADE}
attribute vec4 aAt, aHow; varying vec2 vP; varying vec4 vHow; varying vec3 vW;
void main() { vHow = aHow; vP = position.xz * .78; // aHow.w 1: on an upright board.
  vW = aAt.xyz + (aHow.w > .5 ? vec3(vP.x * aAt.w, -vP.y * aAt.w, .02) : vec3(vP.x * aAt.w, .02, vP.y * aAt.w)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`
const MARK_FRAGMENT = /* glsl */ `
#define FRAGMENT
${SHADE}
varying vec2 vP; varying vec4 vHow; varying vec3 vW;
// A roll of clay around a line: how much it covers, and its light.
vec4 roll(float d, float w, vec2 way, vec3 c, float glow) {
  float a = smoothstep(.012, -.012, abs(d) - w); if (a <= 0.) return vec4(0.);
  float k = clamp(d / w, -1., 1.); vec3 n = normalize(vec3(way.x * k, .25 + sqrt(max(1. - k * k, 0.)), way.y * k)); if (vHow.w > .5) n = vec3(n.x, -n.z, n.y);
  vec3 o = c * (uKeyColor * .75 * max(dot(n, uKey), 0.) + uSky * .8 + uFront) + c * glow + uKeyColor * .25 * pow(max(dot(n, normalize(uKey + vec3(0., .84, .54))), 0.), 24.);
  return vec4(develop(o) * a, a);
}
void over(inout vec4 o, vec4 top) { o = top + o * (1. - top.a); }
void main() {
  // vHow: kind, strength, time of its own, free.
  float r = length(vP), a = atan(vP.y, vP.x), kind = floor(vHow.x + .5), beat = .5 + .5 * sin(uTime * 4.2 + vHow.z); vec2 way = vP / max(r, .001), q = abs(vP); vec4 o = vec4(0.);
  float box = max(q.x, q.y); vec3 gold = vec3(1., .62, .16), cream = vec3(.95, .82, .56), coral = vec3(.95, .2, .09), blue = vec3(.2, .62, .8);
  if (kind < .5) {
    // A lit square with a ring to step into and a ball in its middle.
    float pool = smoothstep(.5, .42, box); o = vec4(vec3(1., .66, .2) * (.5 + .14 * beat) * pool * (.55 + .45 * smoothstep(.1, .6, r)), .25 * pool);
    over(o, roll(r - .31, .036, way, cream, .25 + .25 * beat)); over(o, roll(r, .085, way, cream, .25 + .25 * beat));
  } else if (kind < 1.5) {
    float pool = smoothstep(.5, .42, box); o = vec4(vec3(1., .36, .16) * (.4 + .1 * beat) * pool, .3 * pool);
    // A roll along the edge of the cell, because a piece stands in its middle.
    over(o, roll(box - .43, .045, normalize(step(q.yx, q) * sign(vP) + .001), coral, .3 + .35 * beat));
  } else if (kind < 2.5) {
    float e = (r - .445) / .055, ring = exp(-e * e); o = vec4(vec3(1., .74, .3) * ring * (.5 + .3 * beat), ring * .3);
  } else if (kind < 3.5) {
    // Quiet, and it never moves: a pale sheet over the cell with a thin edge. On an upright board only the edge, around the piece.
    float flat_ = 1. - step(.5, vHow.w), line = smoothstep(.016, .004, abs(mix(r - .03, box, flat_) - .445) - mix(.032, .014, flat_)), sheet = smoothstep(.46, .44, box) * flat_;
    float k = max(line * mix(1., .8, flat_), sheet * .34); o = vec4(vec3(1., .93, .74) * k, k);
  } else if (kind < 4.5) {
    float w = .03 + .012 * beat, z = r - .47 - .03 * (abs(fract(a * 2.5465) - .5) * 4. - 1.); o = vec4(vec3(1., .3, .12) * .3 * smoothstep(.62, .3, r) * (.6 + .4 * beat), .1); o *= smoothstep(.7, .5, r); over(o, roll(z, w, way, coral, .3 + .5 * beat));
  } else if (kind < 5.5) {
    float pool = smoothstep(.62, .3, r); o = vec4(vec3(1., .7, .2) * .34 * pool, .1 * pool); float d = abs(fract((a + uTime * .7) * 1.2732) - .5); over(o, roll(r - .44, .034, way, gold, .4 + .3 * beat) * smoothstep(.13, .17, d));
  } else if (kind < 6.5) {
    float pool = smoothstep(.5, .42, box); o = vec4(vec3(.3, .75, .95) * .22 * pool, .1 * pool); over(o, roll(r - .33, .032, way, blue, .35));
  } else {
    float pool = smoothstep(.52, .4, box); o = vec4(vec3(1., .74, .25) * (.4 + .25 * beat) * pool, .15 * pool); over(o, roll(box - .44, .032, normalize(step(q.yx, q) * sign(vP) + .001), gold, .5 + .4 * beat));
  }
  o *= vHow.y; if (o.a + o.r < .004) discard; gl_FragColor = o;
}`
export type Marks = { mesh: Mesh; clear(): void; put(kind: number, x: number, y: number, z: number, size: number, power: number, own?: number, upright?: boolean): void; done(): void; dispose(): void }
export function createMarks(most: number): Marks {
  const { g, data: [at, how] } = quads(most, ['aAt', 'aHow']); let n = 0
  const m = new ShaderMaterial({ vertexShader: MARK_VERTEX, fragmentShader: MARK_FRAGMENT, uniforms: { ...look }, toneMapped: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2
  return { mesh, clear() { n = 0 }, put(kind, x, y, z, size, power, own = 0, upright = false) { if (n >= most || power <= 0) return; at.setXYZW(n, x, y, z, size * 2); how.setXYZW(n++, kind, power, own, upright ? 1 : 0) }, done() { g.instanceCount = n; mesh.visible = n > 0; at.needsUpdate = how.needsUpdate = true }, dispose() { g.dispose(); m.dispose() } }
}
