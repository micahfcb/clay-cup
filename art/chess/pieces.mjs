/**
 * Sculpts the chess pieces and writes public/models/chess/<set>.bin: for each kind the fine and the light model, in the order
 * king, queen, rook, bishop, knight, pawn. Run: node art/chess/pieces.mjs [players|classic] [kind...]
 * Needs `meshoptimizer`, which comes with the types of Three.js.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { STADIUM } from '../../src/scene/grounds/chess/layout.ts'
import { save } from '../lib/file.mjs'
import { PEOPLE } from './figures.mjs'
import { figure } from './forms.mjs'

const args = process.argv.slice(2), sets = { players: PEOPLE, classic: existsSync(new URL('./classic.mjs', import.meta.url)) ? (await import('./classic.mjs')).CLASSIC : {} }
for (const [set, kinds] of Object.entries(sets)) {
  if (!Object.keys(kinds).length || (args.length && args[0] !== set)) continue
  // Unchanged kinds come from the last run, so that one figure can be tried quickly.
  const cache = join(tmpdir(), `clay-chess-${set}.json`), old = args.length > 1 && existsSync(cache) ? JSON.parse(readFileSync(cache, 'utf8')) : {}, out = []
  for (const [name, make] of Object.entries(kinds)) { const fresh = args.length < 2 || args.includes(name) || !old[name], m = fresh ? await figure(name, make(), STADIUM.key, make.scale ?? 1) : old[name]; old[name] = m; out.push(...m.map((x) => Object.assign(Object.create({ get points() { return this.pos.length / 3 }, get triangles() { return this.idx.length / 3 } }), x))) }
  writeFileSync(cache, JSON.stringify(old)); save(fileURLToPath(new URL(`../../public/models/chess/${set}.bin`, import.meta.url)), out)
}
