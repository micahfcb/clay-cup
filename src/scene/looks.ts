/** The cup, the looks of the ball and the party for a won cup. Loaded only when somebody sees them. */
import type { Vector3, Object3D } from 'three'
import type { Ball, Level } from '../contract.ts'
import type { Pieces, Shared } from './ground.ts'
import type { Shades } from './quads.ts'
import type { Light } from './shade.ts'

/** The cup on the workshop table. `light` gets the light of the table and may make it warmer as the cup rises. */
export type Party = { root: Object3D; focus: [number, number, number, number]; light(base: Light): Light; view(aspect: number): { position: Vector3; target: Vector3; angle: number }; step(dt: number, calm: boolean): 'fast' | 'slow' | null; shade(s: Shades): void; dispose(): void }
type Files = { cupPieces(level: Level): Pieces; ballPieces(look: Ball): Pieces; createParty(shared: Shared, club: string, level: Level, fine: number): Party }
// A glob, and not an import, so that the game also builds while one of the files does not exist yet.
const files = import.meta.glob<Files>(['./pieces/cup.ts', './pieces/balls.ts', './party.ts'])
const load = (path: string) => { const f = files[path]; return f ? f() : Promise.reject(new Error(`${path} does not exist yet`)) }
export const cupPieces = async (level: Level) => (await load('./pieces/cup.ts')).cupPieces(level)
export const ballPieces = async (look: Ball) => (await load('./pieces/balls.ts')).ballPieces(look)
export const createParty = async (...a: Parameters<Files['createParty']>) => (await load('./party.ts')).createParty(...a)
