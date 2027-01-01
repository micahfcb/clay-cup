/** The coach's hand for hints: a clay hand in a knitted sleeve that points at its own origin. Writes public/models/hand.bin */
import { fileURLToPath } from 'node:url'
import { bake } from './lib/bake.mjs'
import { save } from './lib/file.mjs'
import { linear, limb, melt, Mesh, egg, skin, tube, TAU } from './lib/things.mjs'
const tone = linear('#d99a6c'), nail = linear('#f0c3a4'), m = new Mesh()
// Long and rather flat, because the camera looks down on it: the finger must be seen in its whole length.
const finger = limb([[0, .1, .02, .082], [.015, .2, .24, .09], [.035, .31, .52, .1], [.07, .42, .86, .128]])
const palm = egg([.15, .44, 1.04], [.27, .18, .28]), curled = [[.2, .4], [.32, .39], [.42, .4]].map(([x, y], i) => limb([[x, y + .08, .86 + i * .04, .098], [x + .01, y - .05, .76 + i * .05, .092], [x - .01, y - .14, .9 + i * .03, .08]]))
const thumb = limb([[-.03, .42, 1.06, .105], [-.17, .36, .9, .092], [-.17, .3, .74, .08]]), wrist = limb([[.17, .47, 1.2, .2], [.19, .51, 1.44, .235]])
const near = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < r
m.add(skin(melt(.05, finger, melt(.08, palm, wrist), melt(.02, ...curled), thumb), [-.32, -.03, -.12, .62, .8, 1.72], .034, (p) => ({ c: near(p, [0, .175, .015], .062) ? nail : tone, gloss: .45 })))
// The knitted sleeve sits tight on the wrist, so that no dark gap is seen between them.
const cuff = linear('#2f8f96'), band = linear('#f0e7d2')
m.add(tube([[.18, .49, 1.3], [.186, .505, 1.38], [.2, .54, 1.52], [.22, .6, 1.76], [.23, .64, 1.92]], (t) => (t < .04 ? .2 : .245) + .03 * t + .012 * Math.sin(t * 30), 18, (t) => ({ c: t < .3 ? band : cuff, gloss: .15 })))
const { sun, sky } = await bake(m, m.pos, m.nor, { key: [-.78, .5, .26], suns: 16, skies: 48, far: 2, lift: .02 })
for (let i = 0; i < m.points; i++) { m.surf[i * 4] = .25 + .75 * sky[i]; m.surf[i * 4 + 1] = .2 + .8 * sun[i] }
save(fileURLToPath(new URL('../public/models/hand.bin', import.meta.url)), [m]); void TAU
