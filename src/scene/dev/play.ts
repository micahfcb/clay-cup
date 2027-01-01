/** A real match on the real stage, without screens. ?view=title, ?a=club, ?b=club, ?levels=1,2 for two computers, ?pictures, ?game=chess */
import { CLUBS } from '../../clubs.ts'
import type { GameId, Level, Stage } from '../../contract.ts'
import { createMatch } from '../../match/index.ts'
import { loadGame } from '../../sim/index.ts'
import { createStage } from '../index.ts'
const q = new URLSearchParams(location.search), stage: Stage = createStage(document.querySelector('canvas')!), cues: string[] = []
stage.onSound = (c) => { cues.push(c.cue); if (cues.length > 200) cues.shift() }
if (q.has('quality')) stage.settings.quality = q.get('quality') as 'low'
const id = (q.get('game') ?? 'checkers') as GameId, view = q.get('view') as 'title' | null, sides = [{ club: q.get('a') ?? 'barcelona', away: false }, { club: q.get('b') ?? 'realmadrid', away: q.has('away') }]
if (view) stage.look(view)
if (q.has('pictures')) {
  const box = document.querySelector<HTMLElement>('#p')!; box.style.display = 'flex'
  const add = async (s: Parameters<Stage['picture']>[0]) => { const i = new Image(); i.src = await stage.picture(s, 300); box.append(i) }
  await add({ board: id, sides }); for (const c of CLUBS) { await add({ game: 'checkers', kind: 'man', side: { club: c.id, away: false } }); await add({ game: 'checkers', kind: 'king', side: { club: c.id, away: true }, seat: 1 }); await add({ emblem: c.emblem }) }
} else if (!view) {
  const levels = q.get('levels')?.split(',').map(Number) as Level[] | undefined, game = await loadGame(id)
  await stage.open(id, sides); stage.look('play')
  const match = createMatch({ game, seats: sides.map((s, i) => ({ ...s, player: levels ? levels[i] : i ? (Number(q.get('level') ?? 1) as Level) : 'person' })) } as Parameters<typeof createMatch>[0]); stage.follow(match); Object.assign(window, { match })
}
Object.assign(window, { stage, cues, ready: true })
