/**
 * What one game brings to the picture. Each game has its own file or folder in grounds/ and is loaded on demand.
 * See README.md. Places are in board space: one square is 1 unit, the board lies at y 0, seat 0 sits at positive z.
 * The stage turns the cells by half a turn when the player turns the board. The scenery and the sun stay.
 */
import type { BufferGeometry, Object3D, ShaderMaterial, Texture, Vector3 } from 'three'
import type { Cell, GameId, Seat } from '../contract.ts'
import type { Frame } from './camera.ts'
import type { Colors } from './kit.ts'
import type { Field, Light } from './shade.ts'

export type Shared = { clay: Texture; asphalt: Texture; emblems: Texture }
/** The space a piece takes: for shade, for picking up, and for how far it flies. */
export type Body = { radius: number; height: number }

/** The models of the pieces. They can be made and looked at without the ground. */
export interface Pieces {
  kinds: string[]
  body(kind: string): Body
  /** One closed model with its base at y 0. `fine`: 1 for high quality, 0.6 for low. Use `geometry(mesh, true)`. */
  model(kind: string, seat: Seat, kit: Colors, fine: number): BufferGeometry
  /** Small even turns make a handmade row. In radians. 0 for figures that must look straight ahead. */
  careless: number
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
  show: { kind: string; seat: Seat; cell: Cell }[]
  /** Height of the floor for shade under things beside the board. */
  under(x: number, z: number): number
  dispose(): void
}
export type OpenGround = (shared: Shared) => Promise<Ground>

export const GROUNDS: Partial<Record<GameId, () => Promise<{ open: OpenGround; pieces: Pieces }>>> = {
  checkers: () => import('./grounds/checkers/index.ts'),
}
