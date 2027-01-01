/**
 * What one game brings to the picture. Each game has its own file or folder in grounds/ and is loaded on demand.
 * See README.md. Places are in board space: one square is 1 unit, the board lies at y 0, seat 0 sits at positive z.
 * The stage turns the cells by half a turn when the player turns the board. The scenery and the sun stay.
 */
import { Vector3, type BufferGeometry, type Object3D, type ShaderMaterial, type Texture } from 'three'
import type { Ball, Cell, GameId, Piece, Seat } from '../contract.ts'
import type { Frame } from './camera.ts'
import type { Colors } from './kit.ts'
import type { Field, Light } from './shade.ts'

export type Shared = { clay: Texture; asphalt: Texture; emblems: Texture }
/** The space a piece takes: for shade, for picking up, and for how far it flies. */
export type Body = { radius: number; height: number; /** How loud it lands, and how much the ground shakes. 1 is a disc. */ weight?: number; /** Radius of its shade, when it touches the floor only in the middle. */ shade?: number; /** Half width and half depth of a long piece, such as a tile. Its shade is then a box that turns with it. */ box?: [number, number] }
/** How one piece stands. `lean` turns around x and z of the piece, `yaw` around the vertical. */
export type Pose = { pos: Vector3; yaw: number; lean: [number, number]; size: number; /** Stays near the viewer when the board is turned. */ still: boolean }
export type How = 'step' | 'jump' | 'slide' | 'drop'

/** The models of the pieces. They can be made and looked at without the ground. */
export interface Pieces {
  kinds: string[]
  body(kind: string): Body
  /** One closed model with its base at y 0. `fine`: 1 for high quality, 0.6 for low. Use `geometry(mesh, true)`. */
  model(kind: string, seat: Seat, kit: Colors, fine: number, /** Of all seats. The stage always gives them. */ kits?: Colors[], /** The look of loose balls that the player chose. */ ball?: Ball): BufferGeometry
  /** Small even turns make a handmade row. In radians. 0 for figures that must look straight ahead. */
  careless: number
  /** Colour of the emblem, when the usual one would break up the main colour of a side too much. */
  emblem?(kit: Colors): Colors['mark']
  /** True when pieces look toward the other side, as in chess. */
  facing?: boolean
}
export interface Ground {
  id: GameId
  /** Scenery and board. The stage adds it to the scene. */
  root: Object3D
  light: Light
  frame: Frame
  /** Baked light of the floor and the part that it covers. */
  baked: Texture; field: Field
  /** Floor materials that get pressed marks (uDent). */
  floors: ShaderMaterial[]
  cells: Cell[]
  /** Middle of a cell, where the base of a piece stands. */
  at(cell: Cell, out: Vector3): Vector3
  /** Half the width of a cell, for marks and touch. */
  size: number
  pieces: Pieces
  /** Where the clay ball of the n-th captured piece of a seat comes to rest. */
  rest(seat: Seat, n: number, out: Vector3): Vector3
  /** How many pieces a seat starts with. Used to fill the bench when a saved match continues. */
  full: number
  /** A start position for the small picture of the board. */
  show: { kind: string; seat: Seat | null; cell: Cell; stack?: number }[]
  /** Height of the floor for shade under things beside the board. */
  under(x: number, z: number): number
  dispose(): void

  /* ---------- Only for games that need them. A plain board of squares leaves all of this out. ---------- */
  /** Where the lens is sharp on the floor: x, z, and the distances where sharpness starts to go and is gone. */
  focus?: [number, number, number, number]
  /** Half the size of the mark on this cell, when cells differ. */
  spot?(cell: Cell): number
  /** How high a lifted piece goes, when the usual height would hide what stands behind it. */
  lift?: number
  /** Strength of the glow around what can be touched, 1 without it. Less where nearly every cell glows. More than 1: this is the one thing to touch now, so the piece also rises and shines. */
  glow?: number | ((cell: Cell) => number)
  /** True where a ring would be hidden by the piece. There the piece itself rises a little and glows. */
  shines?(cell: Cell): boolean
  /** Wears the colours of the sides. Called after opening, when sides change, when the board is turned, and for the menu picture. */
  dress?(kits: Colors[], flip: boolean): void
  /** Stands a piece itself, in place of `at` and `stack`: heaps, hands, chains, two on one cell. `all`: what is on the board at that moment. */
  pose?(piece: Piece, all: readonly Piece[], out: Pose): void
  /** Whose colours a piece without a seat wears. */
  owner?(piece: Piece): Seat
  /** Finds the cell for a touch. `p`: place on the board, before turning it. `cells`: those that matter now. */
  touch?(p: Vector3, cells: readonly Cell[]): Cell | null
  /** Seconds in the air, seconds until the next beat starts, and height of the arc. */
  pace?: Partial<Record<How, { long: number; next: number; high: number }>>
  /** How many pieces rest on each cell now. */
  tally?(counts: ReadonlyMap<Cell, number>): void
  /** A move takes all pieces of a cell and leaves one at each stop. For the act of the help. */
  sows?: boolean
  /** The board stands upright and looks toward positive z. `z`: its front. `up`: from the base of a cell to its middle. It is never turned. */
  standing?: { z: number; up: number }
  /** Corners of the board, in order, to cut the menu picture out. Without it: the rim of a flat board. */
  outline?: [number, number, number][]
  /** Life in the scenery. Says how often it has to be drawn. `calm`: the player wants less motion. */
  step?(time: number, calm: boolean): 'fast' | 'slow' | null
}
/** The pose of a piece in the world. */
export function poseOf(g: Ground, p: Piece, all: readonly Piece[], flip: boolean): Pose {
  const o: Pose = { pos: new Vector3(), yaw: 0, lean: [0, 0], size: 1, still: false }, own = g.pose
  if (own) own.call(g, p, all, o)
  else { g.at(p.cell, o.pos); o.pos.y += (p.stack ?? 0) * g.pieces.body(p.kind).height; o.yaw = (g.pieces.facing && p.seat === 0 ? Math.PI : 0) + Math.sin(p.id * 7.7) * g.pieces.careless }
  if (flip && !g.standing && !o.still) { o.pos.x *= -1; o.pos.z *= -1; if (own || g.pieces.facing) o.yaw += Math.PI }
  return o
}
export type OpenGround = (shared: Shared) => Promise<Ground>

/** `classic`: another set of pieces for the same board, loaded only when somebody wants it. */
type Place = { open: OpenGround; pieces: Pieces; classic?: () => Promise<Pieces> }
export const GROUNDS: Partial<Record<GameId, () => Promise<Place>>> = {
  four: () => import('./grounds/four/index.ts'),
  tictactoe: () => import('./grounds/tictactoe/index.ts'),
  checkers: () => import('./grounds/checkers/index.ts'),
  chess: () => import('./grounds/chess/index.ts'),
  mancala: () => import('./grounds/mancala/index.ts'),
  ludo: () => import('./grounds/ludo/index.ts'),
  dominoes: () => import('./grounds/dominoes/index.ts'),
  morris: () => import('./grounds/morris/index.ts'),
  reversi: () => import('./grounds/reversi/index.ts'),
}
const sets = new Map<GameId, Promise<Pieces>>()
/** The files of a game, with the set of pieces that the player wants. */
export async function loadGround(game: GameId, classic: boolean): Promise<{ open: OpenGround; pieces: Pieces }> {
  const load = GROUNDS[game]; if (!load) throw new Error(`There is no ground for ${game}`)
  const place = await load(); if (!classic || !place.classic) return place
  let set = sets.get(game); if (!set) { set = place.classic(); sets.set(game, set); set.catch(() => sets.delete(game)) }
  return { open: place.open, pieces: await set }
}
