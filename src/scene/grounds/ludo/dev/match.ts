/** A real match on the real stage. ?game=ludo&clubs=a,b,c&levels=0,1 (0: a person)&skip=200 (moves played before)&seed=5&quality=low&flip */
import type { GameId, Level } from '../../../../contract.ts'
import { createMatch, type SavedMatch } from '../../../../match/index.ts'
import { loadGame } from '../../../../sim/index.ts'
import { createStage } from '../../../index.ts'
const q = new URLSearchParams(location.search), id = (q.get('game') ?? 'ludo') as GameId, stage = createStage(document.querySelector('canvas')!), cues: string[] = [], errors: string[] = []
stage.onSound = (c) => { cues.push(c.cue) }; addEventListener('error', (e) => errors.push(e.message))
if (q.has('quality')) stage.settings.quality = q.get('quality') as 'low'
if (q.has('flip')) stage.settings.flip = true
const clubs = (q.get('clubs') ?? 'barcelona,realmadrid').split(','), sides = clubs.map((c) => ({ club: c.replace('*', ''), away: c.includes('*') })), levels = (q.get('levels') ?? sides.map(() => 1).join()).split(',').map(Number), seed = Number(q.get('seed') ?? 5), game = await loadGame(id)
const players = levels.map((l) => (l ? (l as Level) : ('person' as const))), moves: unknown[] = []; let s = game.start(seed, sides.length), x = seed
for (let i = 0; i < Number(q.get('skip') ?? 0); i++) { const all = game.moves(s); x = (Math.imul(x, 1103515245) + 12345) >>> 0; const m = all[Math.floor((x / 4294967296) * all.length)], next = game.apply(s, m); if (game.result(next)) break; moves.push(m); s = next }
if (q.has('pictures')) {
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;display:flex;flex-wrap:wrap;gap:6px;background:#4a403a;align-content:flex-start;z-index:9'; document.body.append(box)
  const add = async (x: Parameters<typeof stage.picture>[0], size: number) => { const i = new Image(); i.src = await stage.picture(x, size); i.style.width = `${size}px`; box.append(i) }
  await add({ board: id, sides }, 520); for (const kind of q.get('pictures')!.split(',')) for (let n = 0; n < sides.length; n++) await add({ game: id, kind, side: sides[n], seat: n as 0 }, 200)
}
await stage.open(id, sides); stage.look('play')
const saved = { v: 1, game: id, seats: sides.map((d, i) => ({ ...d, player: players[i] })), seed, start: game.start(seed, sides.length), moves, over: false, count: null } as unknown as SavedMatch
const match = createMatch({ game, seed, seats: sides.map((d, i) => ({ ...d, player: players[i] })), ...(moves.length ? { saved } : {}) } as Parameters<typeof createMatch>[0]); stage.follow(match)
Object.assign(window, { stage, match, cues, errors, ready: true })
