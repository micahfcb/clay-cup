/**
 * The one light that all clay shares. There are no light objects in the scene: key, sky, bounce, haze, grade and tone
 * curve are computed here, so that every material, quality step and menu picture agrees.
 *
 * Each place writes its own values into `look` with `setLight`. Two picture reads per material at most:
 *   pieces and scenery: relief + emblems      boards and floors: relief + baked light
 * Shade: `aSurf` carries the baked sun and sky of scenery. Pieces look up the baked light of the ground at the place where
 * their sun ray meets the board, once per point and not per pixel.
 */
import { Color, FrontSide, ShaderMaterial, Texture, Vector2, Vector3, Vector4, type Side } from 'three'

/** Landings that stay pressed into the board. */
export const DENTS = 8
/** Things in the air that throw shade on pieces. */
export const FLYERS = 2

export type Light = {
  /** Toward the sun. */ key: [number, number, number]; keyColor: [number, number, number]
  sky: [number, number, number]; bounce: [number, number, number]; /** Weak light from the camera side. */ front: [number, number, number]
  rim: [number, number, number]; haze: [number, number, number]
  /** How the picture is developed: colour of shade, colour of light, then saturation, contrast, dark corners, brightness. */
  shadeTint: [number, number, number]; lightTint: [number, number, number]; grade: [number, number, number, number]
}
/** The part of the floor that the baked light covers: smallest x and z, width and depth. */
export type Field = [number, number, number, number]

export const look = {
  uTime: { value: 0 }, uKey: { value: new Vector3(-0.7, 0.6, 0.3).normalize() }, uKeyColor: { value: new Color() }, uSky: { value: new Color() }, uBounce: { value: new Color() }, uFront: { value: new Color() }, uRim: { value: new Color() }, uHaze: { value: new Color() },
  uShadeTint: { value: new Color() }, uLightTint: { value: new Color() }, uGrade: { value: new Vector4(1, 1, 0, 1) },
  /** 1 / size of the picture in pixels. x is 0 for menu pictures: no dark corners. */
  uPixel: { value: new Vector2(1 / 1280, 1 / 800) },
  uLightMap: { value: null as Texture | null }, uField: { value: new Vector4(-9.5, -7, 19, 13.5) },
  uFlyer: { value: Array.from({ length: FLYERS }, () => new Vector4(0, -50, 0, 0)) },
  /** A light that passes, such as the windows of a bus: place, 1 / distance along x and z, strength. 0 is off. */
  uPass: { value: new Vector4() },
  /** Middle of interest on the floor and the distance where the lens starts to lose sharpness. */
  uFocus: { value: new Vector4(0, 0, 5, 12) },
}
export function setLight(l: Light) {
  look.uKey.value.set(...l.key).normalize()
  for (const [to, from] of [['uKeyColor', l.keyColor], ['uSky', l.sky], ['uBounce', l.bounce], ['uFront', l.front], ['uRim', l.rim], ['uHaze', l.haze], ['uShadeTint', l.shadeTint], ['uLightTint', l.lightTint]] as const) look[to].value.setRGB(...from)
  look.uGrade.value.set(...l.grade); look.uPass.value.set(0, 0, 0, 0)
}

export const SHADE = /* glsl */ `
uniform float uTime; uniform vec3 uKey, uKeyColor, uSky, uBounce, uFront, uRim, uHaze, uShadeTint, uLightTint; uniform vec4 uGrade, uField, uFocus, uPass; uniform vec2 uPixel;
/** Where the sun ray through a place meets the board, as a place in the baked light. */
vec2 fieldAt(vec3 p) { vec2 q = p.xz - uKey.xz / uKey.y * p.y; return (q - uField.xy) / uField.zw; }
float passing(vec3 p) { if (uPass.w <= 0.) return 1.; return 1. - uPass.w * smoothstep(.62, .8, abs(fract((p.x - uKey.x / uKey.y * p.y) * uPass.y + p.z * uPass.z + uPass.x) - .5) * 2.); }
vec3 filmCurve(vec3 c) {
  vec3 a = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  float l = max(c.r, max(c.g, c.b)), t = (l * (2.51 * l + .03)) / (l * (2.43 * l + .59) + .14);
  return clamp(mix(a, c * (t / max(l, 1e-4)), .45), 0., 1.);
}
#ifdef FRAGMENT
/** From light to the numbers of the screen. Every fragment shader here ends with it. */
vec3 develop(vec3 c) {
  c *= uGrade.w;
  float l = dot(c, vec3(.25, .5, .25));
  c *= mix(uShadeTint, uLightTint, smoothstep(0., .45, l));
  c = max(mix(vec3(l), c, uGrade.x), 0.);
  c = .18 * pow(c / .18, vec3(uGrade.y));
  vec2 v = (gl_FragCoord.xy * uPixel - .5) * step(1e-6, uPixel.x);
  c *= 1. - uGrade.z * smoothstep(.12, .62, dot(v, v) * 1.2);
  c = filmCurve(c);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  return c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
}
#endif
`

const VERTEX = /* glsl */ `
attribute vec3 color; attribute vec4 aSurf;
varying vec3 vW, vN, vC; varying vec4 vS; varying vec2 vUv;
#ifdef EMBLEM
  attribute vec2 aEm; varying vec2 vE;
#endif
#ifdef PIECE
  /** xy: another part of the relief for each piece. z: glow. w: how dark it is, 1 is normal. */
  attribute vec4 aSelf; varying vec2 vSelf; uniform sampler2D uLightMap; uniform vec4 uFlyer[${FLYERS}];
#endif
${SHADE}
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal;
  #ifdef USE_INSTANCING
    mat3 m = mat3(instanceMatrix); n /= vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])); n = m * n; p = instanceMatrix * p;
  #endif
  p = modelMatrix * p; vW = p.xyz; vN = normalize(mat3(modelMatrix) * n); vC = color; vS = aSurf; vUv = uv;
  #ifdef EMBLEM
    vE = aEm;
  #endif
  #ifdef PIECE
    vUv += aSelf.xy; vSelf = vec2(aSelf.z, min(aSelf.w, 1.));
    vec2 light = textureLod(uLightMap, fieldAt(p.xyz), 1.).rg;
    // 2: always in the sun. For balls on a bench, whose own shade lies where their sun ray meets the floor.
    if (aSelf.w > 1.5) light = vec2(1.);
    vS.y *= light.r; vS.x *= mix(light.g, 1., clamp(p.y * 2.5, 0., 1.)) * (.55 + .45 * smoothstep(-.02, .22, position.y));
    for (int i = 0; i < ${FLYERS}; i++) {
      vec3 to = uFlyer[i].xyz - p.xyz; float a = dot(to, uKey), off = length(to - uKey * a) / max(uFlyer[i].w, .01), s = .2 + .15 * a;
      if (uFlyer[i].w > 0. && a > uFlyer[i].w * .9) vS.y *= smoothstep(1. - s, 1. + s, off);
    }
  #endif
  gl_Position = projectionMatrix * viewMatrix * p;
}`

const FRAGMENT = /* glsl */ `
#define FRAGMENT
varying vec3 vW, vN, vC; varying vec4 vS; varying vec2 vUv; uniform sampler2D uRelief; uniform vec2 uRough;
#ifdef EMBLEM
  varying vec2 vE; uniform sampler2D uEmblems; uniform vec3 uEmblemColor;
#endif
#ifdef PIECE
  varying vec2 vSelf;
#endif
#ifdef FLOOR
  uniform sampler2D uLightMap; uniform vec4 uDent[${DENTS}];
#endif
${SHADE}
/** Turns a slope in picture space into a normal in the world. Needs no stored tangents. */
vec3 bend(vec3 n, vec2 at, vec2 d) {
  vec3 q0 = dFdx(vW), q1 = dFdy(vW); vec2 s0 = dFdx(at), s1 = dFdy(at);
  vec3 a = cross(q1, n), b = cross(n, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y;
  float k = max(dot(T, T), dot(B, B));
  return k <= 0. ? n : normalize(n + (T * d.x + B * d.y) * inversesqrt(k));
}
void main() {
  vec3 n = normalize(vN), view = normalize(cameraPosition - vW), c = vC; if (!gl_FrontFacing) n = -n;
  float sun = vS.y * passing(vW), sky = vS.x, gloss = vS.z, metal = vS.w, near = 1. - smoothstep(uFocus.z, uFocus.w, distance(vW.xz, uFocus.xy));
  vec3 r = texture2D(uRelief, vUv).rgb;
  // No darkening where a pixel holds a whole ridge: the relief gets calm instead of noisy.
  vec2 slope = (r.rg * 2. - 1.) * uRough.x * mix(1., .5, metal) * mix(.45, 1., near);
  float groove = (r.b - .5) * uRough.y * (1. - metal);
  #ifdef FLOOR
    vec3 baked = texture2D(uLightMap, (vW.xz - uField.xy) / uField.zw).rgb; sun *= baked.r; sky *= baked.g;
    // Blue: paint above the middle, dirt and cracks below it.
    float paint = smoothstep(.56, .8, baked.b), dirt = smoothstep(.5, .1, baked.b);
    c = mix(c, vec3(.74, .69, .58), paint * .82); c *= 1. - .62 * dirt; gloss *= 1. - dirt; slope *= 1. - .35 * paint;
    for (int i = 0; i < ${DENTS}; i++) {
      // A pressed place: a flat bottom, a steep wall, and a lip of clay that was pushed up around it.
      vec2 v = vW.xz - uDent[i].xy; float d = length(v), w = uDent[i].w; if (w <= 0. || d > uDent[i].z * 1.35) continue;
      float e = (d - uDent[i].z) / .035; float wall = exp(-e * e), lip = exp(-(e - 2.4) * (e - 2.4) * .5);
      n = normalize(n + vec3(-v.x, 0., -v.y) / max(d, .01) * (wall * .55 - lip * .25) * w);
      sky *= 1. - .14 * w * smoothstep(1.2, -1.5, e); slope *= 1. + w * .35 * step(e, 0.);
    }
  #endif
  #ifdef EMBLEM
    slope *= 1. - .4 * step(.0001, vE.x); groove *= 1. - .4 * step(.0001, vE.x);
  #endif
  n = bend(n, vUv, slope);
  #ifdef EMBLEM
    vec3 e = texture2D(uEmblems, vE).rgb; float on = e.b * step(.0001, vE.x);
    n = bend(n, vE * vec2(1., -1.), (e.rg * 2. - 1.) * vec2(1., -1.) * step(.0001, vE.x) * 1.15);
    c = mix(c, uEmblemColor, smoothstep(.3, .85, on)); sky *= 1. - .5 * on * (1. - on) * 4. * .8;
  #endif
  c *= 1. + groove * 1.5; sky *= 1. + min(groove, 0.) * .8;
  #ifdef PIECE
    c *= vSelf.y;
  #endif
  float ndl = dot(n, uKey), lit = max((ndl + .14) / 1.14, 0.), ndv = max(dot(n, view), 0.); vec3 halfway = normalize(uKey + view);
  // Light goes a little way into clay: the edge of the shade is warmer.
  vec3 key = uKeyColor * lit * mix(vec3(1.12, .9, .78), vec3(1.), smoothstep(0., .5, lit)) * sun;
  float up = n.y * .5 + .5; vec3 air = mix(uBounce, uSky, up * up * (3. - 2. * up)) * sky + uFront * (ndv * .7 + .3) * sky;
  vec3 o = c * (key + air);
  float ndh = max(dot(n, halfway), 0.), edge = pow(1. - ndv, 3.);
  vec3 shine = uKeyColor * sun * step(0., ndl) * (pow(ndh, 9.) * .07 + pow(ndh, 36.) * .2 * gloss + pow(ndh, 260.) * 1.6 * smoothstep(.7, 1., gloss))
    + uSky * sky * (pow(max(dot(n, normalize(view + vec3(.25, .9, -.35))), 0.), 14.) * .16 * gloss);
  o += shine * (1. - metal);
  if (metal > .01) {
    // Brushed brass: a warm sky, a dark floor and the sun as a soft streak.
    vec3 m = reflect(-view, n); float h = m.y, toward = max(dot(m, uKey), 0.);
    vec3 env = mix(uBounce * .35, uKeyColor * .5 + uSky * .5, smoothstep(-.2, .22, h)); env = mix(env, uSky * .75, smoothstep(.2, .95, h));
    env = env * (.4 + .6 * sky) + uKeyColor * sun * (pow(toward, 6.) * .9 + pow(toward, 40.) * 3.);
    o = mix(o, c * (env * 1.35 + (key + air) * .2), metal);
  }
  o += uRim * edge * sky * clamp(n.y + .35, 0., 1.) * (.35 + .65 * sun);
  #ifdef PIECE
    o += (c * .8 + vec3(.5, .34, .12)) * vSelf.x * (.25 + edge * 1.6);
  #endif
  o = mix(o, uHaze * (.4 + .6 * dot(o, vec3(.33))), (1. - near) * .4);
  gl_FragColor = vec4(develop(o), 1.);
}`

export type Clay = { kind: 'piece' | 'scenery' | 'floor'; relief: Texture; /** Strength of the relief, and how dark its grooves are. */ rough?: [number, number]; emblems?: Texture; emblemColor?: [number, number, number]; side?: Side; offset?: number }
/** The clay material. Brass, wood, wire and felt are the same material with other numbers in `aSurf`. */
export function clay(o: Clay): ShaderMaterial {
  const defines: Record<string, number> = {}
  if (o.kind === 'piece') defines.PIECE = 1
  if (o.kind === 'floor') defines.FLOOR = 1
  if (o.emblems) defines.EMBLEM = 1
  const [x, y] = o.rough ?? [1, 0.5]
  return new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, defines, side: o.side ?? FrontSide, toneMapped: false,
    uniforms: { ...look, uRelief: { value: o.relief }, uRough: { value: new Vector2(x, y) }, uEmblems: { value: o.emblems ?? null }, uEmblemColor: { value: new Color(...(o.emblemColor ?? [1, 1, 1])) }, uDent: { value: Array.from({ length: DENTS }, () => new Vector4(0, 0, 0.4, 0)) } },
  })
}
