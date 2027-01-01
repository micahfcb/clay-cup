/**
 * The colours of a chess figure. Readable first: hair, hat, clothes, limbs, horse, tower and base all wear the main colour of
 * the side in a few close tones. The second colour is a thin accent. Only the face and the brass crowns are something else.
 */
import type { BufferGeometry } from 'three'
import type { Seat } from '../../../contract.ts'
import { bright, type Colors } from '../../kit.ts'
import { dim, linear, Mesh, mixed, type V3 } from '../../mesh.ts'
import { paint, type Bands, type Paint } from './paint.ts'
import { ZONE } from './zones.ts'

const WHITE: V3 = [0.86, 0.84, 0.8], STRAW = linear('#d29a3e'), BRASS = linear('#f0b440')
/** Close to white. Hair and hats of such a side are pale straw: a white cap around a face would look like a hood. */
const whitish = (c: V3) => bright(c) > 0.45 && Math.min(...c) > Math.max(...c) * 0.5

export type Tones = { main: V3; /** The top of the base, which faces the sun. */ floor: V3; low: V3; deep: V3; high: V3; hair: V3; line: V3 }
export function tones(k: Colors): Tones {
  const pale = bright(k.a) > 0.25, white = whitish(k.a), main = pale ? k.a : dim(k.a, 0.7)
  return {
    main, floor: dim(main, pale ? 0.9 : 0.62), low: dim(main, pale ? 0.92 : 0.76), deep: dim(main, pale ? 0.55 : 0.5), high: mixed(main, WHITE, pale ? 0.3 : 0.12),
    hair: white ? dim(mixed(main, STRAW, 0.9), 0.82) : dim(main, pale ? 0.84 : 0.66), line: k.mark,
  }
}
/** A shirt in one colour. Two thin lines beside the number stand for the pattern of the kit. */
function shirt(k: Colors): Bands | V3 {
  const { main } = tones(k), same = k.a.every((x, i) => Math.abs(x - k.b[i]) < 0.02), c = same ? k.trim : k.b
  if (k.pattern === 'plain') return main
  if (k.pattern === 'hoop') return { along: (_, v) => v, cuts: [0.02, 0.14], colors: [main, c, main] }
  return { along: (u) => u, cuts: [0.1, 0.2, 0.8, 0.9], colors: [main, c, main, c, main] }
}
function table(k: Colors): Record<number, Paint> {
  const t = tones(k), p = (c: V3 | Bands, gloss = 0.4): Paint => ({ c, gloss })
  return {
    [ZONE.shirt]: p(shirt(k), 0.38), [ZONE.cloth]: p(t.low, 0.3), [ZONE.shorts]: p(t.low, 0.35), [ZONE.sock]: p(t.main, 0.3), [ZONE.boot]: p(t.deep, 0.6), [ZONE.plain]: p(t.main), [ZONE.hair]: p(t.hair, 0.5),
    [ZONE.hat]: p(t.hair, 0.42), [ZONE.hatband]: p(k.mark, 0.35), [ZONE.felt]: p(whitish(k.a) ? t.hair : t.low, 0.2), [ZONE.steel]: p(t.high, 0.7), [ZONE.gem]: { c: BRASS, gloss: 0.9, metal: 1 }, [ZONE.band]: p(k.mark, 0.3), [ZONE.number]: p(k.mark, 0.45),
    [ZONE.ballLight]: p(t.high, 0.5), [ZONE.ballDark]: p(t.deep, 0.5), [ZONE.horse]: p(t.main, 0.45), [ZONE.muzzle]: p(t.low, 0.5), [ZONE.mane]: p(t.hair, 0.45), [ZONE.leather]: p(k.mark, 0.5),
    [ZONE.tower]: p(t.main, 0.3), [ZONE.skirt]: p(t.main, 0.35), [ZONE.hollow]: p(dim(t.main, bright(t.main) > 0.25 ? 0.5 : 0.3), 0.1), [ZONE.trim]: p(k.mark), [ZONE.keeper]: p(t.low), [ZONE.glove]: p(t.high),
  }
}

/** Paints a figure for its side. Skin gets no relief, because long prints on a chin look like a beard, and the underside of a face gets more light. */
export function team(m: Mesh, g: BufferGeometry, kind: string, seat: Seat, kit: Colors): Mesh {
  const own = table(kit), from = m.points; let skin: V3 = [0, 0, 0]
  paint(m, g, kind, seat, kit, (zone, p) => { if (zone === ZONE.skin) skin = p.c as V3; return own[zone] ?? p })
  for (let i = from; i < m.points; i++) {
    if (skin.some((x, k) => Math.abs(m.col[i * 3 + k] - x) > 1e-5)) continue
    m.uv[i * 2] = m.uv[i * 2 + 1] = 0.5
    const y = m.nor[i * 3 + 1], down = Math.min(1, Math.max(0, 0.15 - y * 1.6)); if (!down) continue
    for (const k of [0, 1]) m.surf[i * 4 + k] += (1 - m.surf[i * 4 + k]) * down * 0.7
    if (y < 0) { const x = m.nor[i * 3], z = m.nor[i * 3 + 2], up = y * 0.35, l = Math.hypot(x, up, z) || 1; m.nor[i * 3] = x / l; m.nor[i * 3 + 1] = up / l; m.nor[i * 3 + 2] = z / l }
  }
  return m
}
