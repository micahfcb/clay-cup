/**
 * The players of nine men's morris: hands on the hips, one foot on the ball. Seat 0 wears a quiff, seat 1 two puffs of hair.
 * Writes public/models/morris-players.bin: for each seat the fine and the light model. They look toward -z and get their kit when a match opens.
 * Run: node art/morris-players.mjs
 */
import { fileURLToPath } from 'node:url'
import { FOOT as T } from '../src/scene/grounds/chess/zones.ts'
import { figure, loft, number } from './chess/forms.mjs'
import { face, hair, head, limbs } from './chess/people.mjs'
import { save } from './lib/file.mjs'
import { egg, melt, sphere } from './lib/sculpt.mjs'

const across = (half, low, high) => (p) => [p[0] / (2 * half) + .5, (p[1] - low) / (high - low)]
const H = [0, .735, -.085], R = .172, UP = .32

/** A quiff, or two puffs. */
const HAIR = [
  () => hair(H, R, { up: UP, low: .4, tufts: [limbs([.05, .885, -.12, .05], [-.03, .925, -.11, .05], [-.075, .945, -.07, .018])] }),
  () => melt(.02, hair(H, R, { up: UP, low: .3, thick: .06 }), sphere([.135, .87, .02], .078), sphere([-.135, .87, .02], .078)),
]
/** The ball under the foot: middle and radius. */
const BALL = [.1, T + .085, -.2], BR = .088
function player(seat) {
  const skull = head(H, R, { up: UP, jaw: .8 }), K = [[-.064, .345, 0], [-.078, .235, -.012], [-.088, .15, .005]], L = [[.062, .345, -.005], [.098, .345, -.13], [.098, .305, -.19]], r = .05
  const torso = loft([[.345, .1, .088, .0], [.4, .112, .096, -.01], [.48, .126, .098, -.02], [.55, .114, .086, -.035], [.61, .05, .048, -.055]], .025)
  // Elbows out, fists on the hips.
  const arms = [-1, 1].map((s) => [[s * .115, .555, -.035], [s * .235, .455, .01], [s * .125, .385, -.045]])
  const half = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), sleeve = (a) => limbs([...a[0], .05], [...half(a[0], a[1], .6), .053]), arm = (a) => melt(.02, limbs([...half(a[0], a[1], .5), .036], [...a[1], .034], [...a[2], .033]), sphere(a[2], .043))
  const leg = (q, z) => z === 'skin' ? limbs([...q[0], r * .9], [...q[1], r * .82], [...q[2], r * .7]) : z === 'sock' ? limbs([...half(q[1], q[2], .28), r * .98], [...q[2], r * .88]) : limbs([...q[0], r * 1.5], [...half(q[0], q[1], .72), r * 1.5])
  const boots = melt(.02, melt(.03, egg([-.092, .148, -.04], [.05, .04, .09]), egg([-.09, .158, .005], [.046, .048, .05])), melt(.03, egg([.1, .288, -.225], [.048, .038, .085]), egg([.1, .3, -.185], [.044, .046, .046])))
  const B = [-.34, T - .02, -.34, .34, 1.02, .36], S = .0125, P = [[0, 1, 0], [.72, .3, -.62], [-.72, .3, -.62], [0, .25, -1], [.9, -.2, .3], [-.9, -.2, .3]].map((d) => { const l = Math.hypot(...d); return d.map((v, i) => BALL[i] + v / l * BR) })
  const ball = sphere(BALL, BR), patch = (p) => Math.min(...P.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))) - .036
  return [
    { zone: 'skin', f: melt(.01, leg(L, 'skin'), leg(K, 'skin')), box: B, size: S }, { zone: 'sock', f: melt(.01, leg(L, 'sock'), leg(K, 'sock')), box: B, size: S }, { zone: 'boot', f: boots, box: B, size: S },
    { zone: 'ballLight', f: ball, box: B, size: S }, { zone: 'ballDark', f: (p) => Math.max(ball(p) - .003, patch(p)), box: B, size: .0115 },
    { zone: 'shorts', f: melt(.035, egg([0, .36, .0], [.118, .06, .098]), leg(L, 'shorts'), leg(K, 'shorts')), box: B, size: S },
    { zone: 'shirt', f: melt(.03, torso, sleeve(arms[0]), sleeve(arms[1])), box: B, size: S, kit: across(.135, .35, .59) },
    { zone: 'skin', f: arm(arms[0]), box: B, size: .0115 }, { zone: 'skin', f: arm(arms[1]), box: B, size: .0115 },
    { zone: 'skin', f: skull, box: B, size: S, soft: 1.3 }, { zone: 'hair', f: HAIR[seat](), box: B, size: S, soft: 1.5 },
    ...face(skull, H, R, { up: UP, smile: .8, brow: .5, eye: .225, mood: .1 }),
    { zone: 'number', make: (fine) => number(['9', '7'][seat], torso, [0, .475], .155, .0125, fine ? 5 : 3) },
  ]
}
const out = []
for (let seat = 0; seat < 2; seat++) out.push(...await figure(`player ${seat}`, player(seat), [-.6, .75, -.3], 1.06))
for (const m of out) for (let i = 0; i < m.points; i++) { const open = Math.min(1, .45 + .75 * m.surf[i * 4]); m.surf[i * 4 + 1] = open; m.surf[i * 4 + 2] = open }
save(fileURLToPath(new URL('../public/models/morris-players.bin', import.meta.url)), out)
