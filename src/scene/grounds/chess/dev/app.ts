/** The real app with chess switched on, before chess is on the list of games. ?a=club ?b=club ?levels=1,2 ?quality=low ?flip ?pictures ?ui&lesson=4 */
import type { GameId, Level } from '../../../../contract.ts'
import { GAMES } from '../../../../games.ts'
import { GROUNDS } from '../../../ground.ts'

GROUNDS.chess ??= () => import('../index.ts')
if (!GAMES.includes('chess')) GAMES.push('chess')
await import('../../../../main.tsx')
const { director } = await import('../../../../ui/director.ts'), { createMatch } = await import('../../../../match/index.ts'), { loadGame } = await import('../../../../sim/index.ts'), { KINDS } = await import('../pieces.ts')
const q = new URLSearchParams(location.search), wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
while (!director.stage) await wait(50)
const stage = director.stage, sides = [{ club: q.get('a') ?? 'barcelona', away: false }, { club: q.get('b') ?? 'realmadrid', away: q.has('away') }]
if (q.has('quality')) stage.settings.quality = q.get('quality') as 'low'
if (q.get('set') === 'classic') stage.settings.classic = true
if (q.has('flip')) stage.settings.flip = true
if (q.has('pictures')) {
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:99;display:flex;flex-wrap:wrap;gap:8px;padding:12px;background:#4a403a;align-content:flex-start'; document.body.append(box)
  const add = async (s: Parameters<typeof stage.picture>[0]) => { const i = new Image(); i.src = await stage.picture(s, 400); i.style.cssText = 'width:190px;height:190px'; box.append(i) }
  await add({ board: 'chess', sides }); for (const seat of [0, 1] as const) for (const kind of KINDS) await add({ game: 'chess', kind, side: sides[seat], seat })
} else if (q.has('levels')) {
  const levels = q.get('levels')!.split(',').map(Number) as Level[], id: GameId = 'chess'
  await stage.open(id, sides); stage.look('play'); const match = createMatch({ game: await loadGame(id), seats: sides.map((s, i) => ({ ...s, player: levels[i] })) } as Parameters<typeof createMatch>[0]); stage.follow(match); Object.assign(window, { match })
}
/* ?ui: a match in the real screens. ?taps=52,36,...: cells to tap, one after the other. A tap waits until it is the turn of the person. */
if (q.has('ui')) {
  director.pick('chess'); director.choose({ teams: sides.map((s, i) => ({ club: s.club, person: i === 0 || q.has('two') })), level: 1 }); director.play()
  if (q.has('lesson')) { director.learn(Number(q.get('lesson'))); await wait(600) }
  const free = async () => { while (!director.match || director.now.loading !== null || director.match.view.busy || director.match.view.thinking || (director.match.view.turn !== 0 && !q.has('two'))) await wait(60); await wait(500) }
  for (const c of (q.get('taps') ?? '').split(',').filter(Boolean)) { await free(); while (director.match!.view.lesson && director.match!.view.lesson.state !== 'try') await wait(100); director.match!.tap(Number(c)); await wait(250) }
  if (q.has('help')) { await free(); director.match!.help(true); director.match!.tap(Number(q.get('help'))) }
  await wait(Number(q.get('wait') ?? 1200)); document.title = JSON.stringify(stage.stats())
}
Object.assign(window, { stage, director, ready: true })
