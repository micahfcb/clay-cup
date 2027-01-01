/**
 * The runners of ludo: four players in a running pose, one for each seat, with other hair. Writes public/models/ludo-runners.bin:
 * for each seat the fine and the light model. They look toward -z and are painted in the kit of a side when a match opens.
 * Run: node art/ludo-runners.mjs
 */
import { fileURLToPath } from 'node:url'
import { FOOT as T } from '../src/scene/grounds/chess/zones.ts'
import { figure, loft, number } from './chess/forms.mjs'
import { face, hair, head, limbs } from './chess/people.mjs'
import { save } from './lib/file.mjs'
import { egg, melt, sphere } from './lib/sculpt.mjs'

const across = (half, low, high) => (p) => [p[0] / (2 * half) + .5, (p[1] - low) / (high - low)]
const H = [0, .735, -.085], R = .172, UP = .32

/** Hair per seat: a quiff, two puffs, a long tail, short curls. */
const HAIR = [
  () => hair(H, R, { up: UP, low: .4, tufts: [limbs([.05, .885, -.12, .05], [-.03, .925, -.11, .05], [-.075, .945, -.07, .018])] }),
  () => melt(.02, hair(H, R, { up: UP, low: .3, thick: .06 }), sphere([.135, .87, .02], .078), sphere([-.135, .87, .02], .078)),
  () => melt(.03, hair(H, R, { up: UP, low: .42 }), limbs([0, .86, .07, .05], [.02, .865, .16, .058], [.05, .79, .25, .05], [.06, .71, .285, .016])),
  () => { const cap = hair(H, R, { up: UP, low: .36, thick: .05 }), curls = []; for (let i = 0; i < 15; i++) { const a = i * 2.39996, e = Math.acos(1 - (i + .5) / 15 * .95), d = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)]; if (d[2] < -.72) continue; curls.push(sphere([H[0] + d[0] * R * .98, H[1] + d[1] * R * 1.0 + .012, H[2] + .02 + d[2] * R * .98], .056)) } return melt(.014, cap, ...curls) },
]
function runner(seat) {
  const skull = head(H, R, { up: UP, jaw: .8 }), L = [[.062, .345, -.005], [.082, .315, -.165], [.084, .185, -.085]], K = [[-.062, .345, .005], [-.078, .22, .07], [-.084, .255, .215]], r = .05
  const torso = loft([[.345, .1, .088, .0], [.4, .112, .096, -.012], [.48, .124, .098, -.035], [.55, .112, .084, -.055], [.61, .05, .048, -.07]], .025)
  // Left arm swings back, right arm forward.
  const arms = { l: [[-.11, .555, -.055], [-.205, .47, -.13], [-.13, .505, -.245]], r: [[.11, .555, -.055], [.215, .475, .05], [.235, .39, -.055]] }
  const sleeve = (a) => limbs([...a[0], .05], [...a[0].map((v, i) => v + (a[1][i] - v) * .62), .053]), arm = (a) => melt(.02, limbs([...a[0].map((v, i) => v + (a[1][i] - v) * .5), .036], [...a[1], .034], [...a[2], .033]), sphere(a[2], .044))
  const half = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), leg = (q, z) => z === 'skin' ? limbs([...q[0], r * .9], [...q[1], r * .82], [...q[2], r * .7]) : z === 'sock' ? limbs([...half(q[1], q[2], .28), r * .98], [...q[2], r * .88]) : limbs([...q[0], r * 1.5], [...half(q[0], q[1], .72), r * 1.5])
  // The front foot lands on its heel, the back foot points up.
  const boots = melt(.02, melt(.03, egg([.084, .165, -.13], [.05, .042, .09]), egg([.084, .172, -.085], [.046, .05, .05])), melt(.03, egg([-.086, .27, .265], [.046, .078, .042]), egg([-.084, .245, .225], [.045, .046, .045])))
  const B = [-.34, T - .02, -.34, .34, 1.02, .36], S = .0125
  return [
    { zone: 'skin', f: melt(.01, leg(L, 'skin'), leg(K, 'skin')), box: B, size: S }, { zone: 'sock', f: melt(.01, leg(L, 'sock'), leg(K, 'sock')), box: B, size: S }, { zone: 'boot', f: boots, box: B, size: S },
    { zone: 'shorts', f: melt(.035, egg([0, .36, .0], [.118, .06, .098]), leg(L, 'shorts'), leg(K, 'shorts')), box: B, size: S },
    { zone: 'shirt', f: melt(.03, torso, sleeve(arms.l), sleeve(arms.r)), box: B, size: S, kit: across(.135, .35, .59) },
    { zone: 'skin', f: arm(arms.l), box: B, size: .0115 }, { zone: 'skin', f: arm(arms.r), box: B, size: .0115 },
    { zone: 'skin', f: skull, box: B, size: S, soft: 1.3 }, { zone: 'hair', f: HAIR[seat](), box: B, size: S, soft: 1.5 },
    ...(seat === 3 ? [{ zone: 'trim', f: (p) => Math.max(grown(skull)(p), Math.abs((p[1] - H[1] - .085) * Math.cos(UP) + (p[2] - H[2]) * Math.sin(UP)) - .02), box: B, size: .011 }] : []),
    ...face(skull, H, R, { up: UP, smile: .9, brow: .5, eye: .225, mood: .1 }),
    { zone: 'number', make: (fine) => number(['9', '7', '11', '10'][seat], torso, [0, .475], .155, .0125, fine ? 5 : 3) },
  ]
}
const grown = (f) => (p) => f(p) - .016
const out = []
for (let seat = 0; seat < 4; seat++) out.push(...await figure(`runner ${seat}`, runner(seat), [.2, 1, .1], 1.06))
// A runner turns with the way, so no side of it is always in the sun: only the sky is kept.
for (const m of out) for (let i = 0; i < m.points; i++) { const open = Math.min(1, .45 + .75 * m.surf[i * 4]); m.surf[i * 4 + 1] = open; m.surf[i * 4 + 2] = open }
save(fileURLToPath(new URL('../public/models/ludo-runners.bin', import.meta.url)), out)
