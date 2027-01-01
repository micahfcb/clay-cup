/** Draws public/icons/icon.svg: the clay cup with the ball. Then run `npm run icons`. */
import { writeFileSync } from 'node:fs'

type V = [number, number, number]
const PHI = (1 + Math.sqrt(5)) / 2, cx = 256, cy = 172, R = 78
const norm = (v: V): V => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l] }
const turn = ([x, y, z]: V): V => { const a = 0.42, b = -0.36, x1 = x * Math.cos(a) + z * Math.sin(a), z1 = -x * Math.sin(a) + z * Math.cos(a); return [x1, y * Math.cos(b) - z1 * Math.sin(b), y * Math.sin(b) + z1 * Math.cos(b)] }
const centers: V[] = []
for (const a of [-1, 1]) for (const b of [-1, 1]) centers.push([0, a, b * PHI], [a, b * PHI, 0], [b * PHI, 0, a])
// Corners of the ball: a third of the way along each edge of an icosahedron.
const edge = (a: V, b: V) => Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - 2) < 0.01
const corner = (a: V, b: V): V => norm([a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3, a[2] + (b[2] - a[2]) / 3])
const put = (v: V) => `${(cx + v[0] * R).toFixed(1)} ${(cy - v[1] * R).toFixed(1)}`
let panels = '', seams = ''
for (const c of centers) {
  const n = turn(norm(c)), around = centers.filter((o) => edge(c, o))
  if (n[2] > -0.15) {
    const pts = around.map((o) => turn(corner(c, o))), u = norm([n[1], -n[0], 0.0001]), w: V = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]
    pts.sort((p, q) => Math.atan2(p[0] * w[0] + p[1] * w[1] + p[2] * w[2], p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) - Math.atan2(q[0] * w[0] + q[1] * w[1] + q[2] * w[2], q[0] * u[0] + q[1] * u[1] + q[2] * u[2]))
    panels += `M${pts.map(put).join('L')}Z`
  }
  for (const o of around) { const p = turn(corner(c, o)), q = turn(corner(o, c)); if (c < o && p[2] > -0.1 && q[2] > -0.1) seams += `M${put(p)}L${put(q)}` }
}
const cup = 'M146 214 C146 206 366 206 366 214 C368 270 356 316 346 352 C342 372 338 392 338 408 C338 424 174 424 174 408 C174 392 170 372 166 352 C156 316 144 270 146 214 Z'
const handle = (s: number) => `M${256 + s * 104} 244 C${256 + s * 176} 232 ${256 + s * 170} 346 ${256 + s * 88} 334`
writeFileSync(new URL('../../public/icons/icon.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0b27c"/><stop offset=".55" stop-color="#8d6f63"/><stop offset="1" stop-color="#3f455c"/></linearGradient>
    <linearGradient id="cup" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#e0724a"/><stop offset=".3" stop-color="#cf5730"/><stop offset=".72" stop-color="#a83c1d"/><stop offset="1" stop-color="#742612"/></linearGradient>
    <linearGradient id="brass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b9803a"/><stop offset=".22" stop-color="#ffe3a1"/><stop offset=".5" stop-color="#d9a04c"/><stop offset="1" stop-color="#7c4e1e"/></linearGradient>
    <radialGradient id="ball" cx=".34" cy=".28" r=".85"><stop offset="0" stop-color="#fffaf0"/><stop offset=".5" stop-color="#e9dcc3"/><stop offset="1" stop-color="#948a92"/></radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <path d="M180 412 C260 436 420 420 436 396 C446 380 380 372 330 374 Z" fill="#1d1a2c" fill-opacity=".38"/>
  <path d="${handle(1)}" fill="none" stroke="#6b2310" stroke-width="40" stroke-linecap="round"/><path d="${handle(1)}" fill="none" stroke="#a83c1d" stroke-width="30" stroke-linecap="round"/>
  <path d="${handle(-1)}" fill="none" stroke="#8a3116" stroke-width="40" stroke-linecap="round"/><path d="${handle(-1)}" fill="none" stroke="#d9663d" stroke-width="28" stroke-linecap="round"/>
  <ellipse cx="256" cy="214" rx="110" ry="25" fill="#3a1409"/>
  <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#ball)"/>
  <path d="${seams}" fill="none" stroke="#9a8d80" stroke-width="3.5" stroke-linecap="round"/>
  <path d="${panels}" fill="#33384c" stroke="#33384c" stroke-width="3" stroke-linejoin="round"/>
  <path d="M146 214 C150 244 362 244 366 214 ${cup.slice(cup.indexOf('C368'))}" fill="url(#cup)"/>
  <path d="M148 216 C154 245 358 245 364 216" fill="none" stroke="#f09a72" stroke-width="7" stroke-linecap="round"/>
  <path d="M164 340 C190 356 322 356 348 340 L342 368 C318 383 194 383 170 368 Z" fill="url(#brass)"/>
  <path d="M176 262 C176 290 180 306 184 322" fill="none" stroke="#f2a07a" stroke-opacity=".55" stroke-width="12" stroke-linecap="round"/>
</svg>
`)
