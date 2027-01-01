/** The coach's hand for hints: a clay hand in a knitted sleeve that points at its own origin. Writes public/models/hand.bin */
import { fileURLToPath } from 'node:url'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { linear, limb, melt, Mesh, egg, skin, tube, TAU } from './lib/things.mjs'
const tone = linear('#d99a6c'), nail = linear('#f0c3a4'), m = new Mesh()
const finger = limb([[0, .09, .02, .085], [.02, .26, .16, .092], [.05, .44, .36, .105], [.08, .56, .58, .13]])
const palm = egg([.14, .58, .74], [.25, .17, .27]), curled = [[.17, .5], [.29, .5], [.39, .52]].map(([x, y], i) => limb([[x, y + .1, .56 + i * .03, .095], [x + .01, y - .04, .46 + i * .05, .09], [x - .01, y - .13, .6 + i * .03, .08]]))
const thumb = limb([[-.02, .55, .74, .1], [-.13, .46, .58, .088], [-.1, .4, .44, .078]]), wrist = limb([[.15, .6, .9, .17], [.17, .66, 1.12, .165]])
const near = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < r
m.add(skin(melt(.05, finger, melt(.07, palm, wrist), melt(.018, ...curled), thumb), [-.3, -.03, -.12, .58, .86, 1.25], .034, (p) => ({ c: near(p, [-.005, .13, -.055], .05) ? nail : tone, gloss: .45 })))
const cuff = linear('#2f8f96'), band = linear('#f0e7d2')
m.add(tube([[.165, .64, 1.04], [.172, .66, 1.12], [.18, .69, 1.24], [.2, .76, 1.5], [.21, .8, 1.66]], (t) => .215 + .03 * t + .012 * Math.sin(t * 30), 18, (t) => ({ c: t < .3 ? band : cuff, gloss: .15 })))
const { sun, sky } = await bake(m, m.pos, m.nor, { key: [-.78, .5, .26], suns: 16, skies: 48, far: 2, lift: .02 })
for (let i = 0; i < m.points; i++) { m.surf[i * 4] = .25 + .75 * sky[i]; m.surf[i * 4 + 1] = .2 + .8 * sun[i] }
save(fileURLToPath(new URL('../public/models/hand.bin', import.meta.url)), [m]); void TAU
