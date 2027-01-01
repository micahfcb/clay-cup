/** The cup run: the trophy shelf where it starts, the way to the cup, the moment when the cup is lifted, and the looks. */
import { useState } from 'react'
import { CLUBS } from '../clubs.ts'
import type { Ball, Dance, GameId, Level } from '../contract.ts'
import { file } from '../files.ts'
import { LOOKS, type Look, type News, type Run, unlocked } from '../match/cup.ts'
import { director, type Now } from './director.ts'
import { Art, Bar, clubName, Key, Levels, open, Picture, Sign } from './parts.tsx'
import { BALL_NAMES, DANCE_NAMES, GAME_NAMES, ROUND_NAMES } from './words.ts'

const emblem = (club: string) => ({ emblem: club })
/** The cup in the colors of a club. */
const Trophy = ({ club, level, size = 256, className }: { club: string; level?: Level; size?: number; className?: string }) => <Picture of={level ? { trophy: club, level } : { trophy: club }} size={size} or="cup" className={`trophy ${className ?? ''}`} />

/** All clubs on two shelves. A club that has won stands there with its cup. Here a run starts, and the looks are chosen. */
export function Cups({ now }: { now: Now }) {
  const cup = now.memory.cup, run = cup.run
  const [club, setClub] = useState(run?.club ?? now.fresh ?? director.ownClub), [level, setLevel] = useState<Level>(run?.level ?? director.setup.level)
  const [ask, setAsk] = useState(false), [looks, setLooks] = useState(false), same = run?.club === club
  const go = () => (same ? director.go('way') : run ? setAsk(true) : director.startCup(club, level))
  return (
    <main className="screen shelf cups">
      <div className="corner top left"><Key sign="back" label="Back" cue="back" onPress={() => director.back()} /></div>
      <h2 className="heading">The Clay Cup</h2>
      <div className="racks" role="radiogroup" aria-label="Pick a club">
        {[CLUBS.slice(0, 6), CLUBS.slice(6)].map((row, r) => (
          <div key={r} className="rack">
            <div className="plank" aria-hidden="true" />
            {row.map((c) => {
              const won = cup.cups[c.id]
              return (
                <button key={c.id} type="button" role="radio" aria-checked={club === c.id} aria-label={`${c.name}${won ? `, ${won.count} ${won.count === 1 ? 'cup' : 'cups'}` : ''}`} className={`place ${club === c.id ? 'is-on' : ''} ${won ? 'has-cup' : ''} ${now.fresh === c.id ? 'is-fresh' : ''}`} onClick={() => { director.cue('pick'); setClub(c.id) }}>
                  {won ? <Trophy club={c.id} level={won.level} /> : <Picture of={emblem(c.id)} size={200} />}
                  {won && won.count > 1 && <b>{won.count}</b>}
                  <span className="tag">{c.short}</span>
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <div className="foot">
        <button type="button" className="looks-key" aria-label="Balls and dances" onClick={() => { director.cue('press'); setLooks(true) }}><Picture of={{ ball: cup.ball }} size={160} or="ball" /><Dancers dance={cup.dance} /></button>
        <Levels level={same ? run.level : level} pick={same ? undefined : (l) => { director.cue('pick'); setLevel(l) }} />
        <Bar main className="big" sign="play" label={same ? 'Continue' : 'Start'} onPress={go} autoFocus />
      </div>
      {looks && <Looks now={now} done={() => setLooks(false)} />}
      {ask && run && (
        <dialog className="cover" ref={open} onCancel={(e) => { e.preventDefault(); setAsk(false) }}>
          <div className="slab sheet swap-cup">
            <h2>Start a new cup?</h2>
            <div className="row">
              <div><Picture of={emblem(run.club)} size={200} /><Bar main sign="next" label="Keep going" onPress={() => director.go('way')} /></div>
              <div><Picture of={emblem(club)} size={200} /><Bar sign="play" label="New cup" onPress={() => director.startCup(club, level)} /></div>
            </div>
          </div>
        </dialog>
      )}
    </main>
  )
}

/** Own club, three rivals, and the cup. A ball lies on the rounds that are won. */
function Steps({ run, size = 200 }: { run: Run; size?: number }) {
  return (
    <ol className="steps" aria-label={`${run.round} of 3 rounds won`}>
      <li className="is-own"><Picture of={emblem(run.club)} size={size} /></li>
      {run.rivals.map((id, i) => (
        <li key={id} className={i < run.round ? 'is-won' : i === run.round ? 'is-now' : 'is-far'} aria-label={`${ROUND_NAMES[i]}: ${clubName(id)}${i < run.round ? ', won' : ''}`}>
          <i aria-hidden="true" /><Picture of={emblem(id)} size={size} />{i < run.round && <Art name="ball" className="is-done" />}
        </li>
      ))}
      <li className="is-cup"><i aria-hidden="true" /><Trophy club={run.club} /></li>
    </ol>
  )
}
export function Way({ now }: { now: Now }) {
  const run = now.memory.cup.run
  if (!run) return null
  const games: GameId[] = run.match ? [run.match.game] : run.offer
  return (
    <main className="screen way">
      <div className="corner top left"><Key sign="back" label="Back" cue="back" onPress={() => director.back()} /></div>
      <h2 className="heading">{ROUND_NAMES[run.round]}</h2>
      <div className="corner top right"><button type="button" className="cup-key" aria-label="All cups" onClick={() => { director.cue('press'); director.go('cups') }}><Trophy club={run.club} /></button></div>
      <Steps run={run} />
      <div className="offers">
        {games.map((g, i) => (
          <div key={g} className="offer">
            <button type="button" className="slab pick-game" aria-label={`${run.match ? 'Continue' : 'Play'} ${GAME_NAMES[g]}`} autoFocus={!i} onClick={() => { director.cue('pick'); director.playCup(g) }}>
              <img className="board-picture" src={file(`ui/boards/${g}.webp`)} alt="" draggable={false} />
              <span className="club">{run.match && <Sign name="play" />}{GAME_NAMES[g]}</span>
            </button>
            {!run.match && director.isNew(g) && <Bar sign="learn" label="Learn" onPress={() => director.learnFor(g)} />}
          </div>
        ))}
        {run.match && <Key sign="swap" label="Pick another game" onPress={() => director.otherGame()} />}
      </div>
    </main>
  )
}

/** The cup in the light. The stage shows it. Without the stage's own scene a picture takes its place. */
export function Lift({ now }: { now: Now }) {
  const news = now.news as Extract<News, { to: 'cup' }>, look = news.look
  return (
    <main className="screen lift">
      <h2 className="heading">{clubName(news.club)} wins!</h2>
      {!director.stage?.celebrate && <Trophy club={news.club} level={news.level} size={640} className="big-cup" />}
      {look && (
        <div className="slab gift">
          {'ball' in look ? <Picture of={look} size={256} or="ball" /> : <Dancers dance={look.dance} />}
          <span><b>{'ball' in look ? 'New ball!' : 'New dance!'}</b><span>{'ball' in look ? BALL_NAMES[look.ball] : DANCE_NAMES[look.dance]}</span></span>
        </div>
      )}
      <div className="corner bottom right"><Bar main className="big" sign="next" label="To the shelf" onPress={() => director.go('cups', news.club)} autoFocus /></div>
    </main>
  )
}

/** A dance, done by three small balls. */
const Dancers = ({ dance }: { dance: Dance }) => <span className={`dancers is-${dance}`} aria-hidden="true"><Art name="ball" /><Art name="ball" /><Art name="ball" /></span>

function Looks({ now, done }: { now: Now; done: () => void }) {
  const cup = now.memory.cup, { balls, dances } = unlocked(cup), all: Look[] = [{ ball: 'clay' }, { dance: 'hop' }, ...LOOKS]
  const tile = (look: Look) => {
    const isBall = 'ball' in look, has = isBall ? balls.includes(look.ball) : dances.includes(look.dance), on = isBall ? cup.ball === look.ball : cup.dance === look.dance
    const name = isBall ? BALL_NAMES[look.ball as Ball] : DANCE_NAMES[look.dance]
    return (
      <button key={name} type="button" role="radio" aria-checked={on} disabled={!has} aria-label={has ? name : `${name}. Win a cup to open it`} className={`pick ${on ? 'is-on' : ''} ${has ? '' : 'is-shut'}`} onClick={() => director.wear(look)}>
        {isBall ? <Picture of={look} size={200} or="ball" /> : <Dancers dance={look.dance} />}
        {has ? <span>{name}</span> : <Art name="cup" className="price" />}
      </button>
    )
  }
  return (
    <dialog className="cover" ref={open} onCancel={(e) => { e.preventDefault(); done() }} onClick={(e) => { if (e.target === e.currentTarget) { director.cue('back'); done() } }}>
      <div className="tray looks">
        <div role="radiogroup" aria-label="Ball">{all.filter((l) => 'ball' in l).map(tile)}</div>
        <div role="radiogroup" aria-label="Dance">{all.filter((l) => 'dance' in l).map(tile)}</div>
        <Key main sign="check" label="Done" onPress={done} />
      </div>
    </dialog>
  )
}

/** The cup on the shelf with all games. Three balls show how far the run under way has come. */
export function CupKey({ now }: { now: Now }) {
  const run = now.memory.cup.run
  return (
    <button type="button" className="cup-place" aria-label={run ? `The Clay Cup: ${ROUND_NAMES[run.round]}` : 'The Clay Cup'} onClick={() => { director.cue('pick'); director.go(run ? 'way' : 'cups') }}>
      <Trophy club={run?.club ?? director.ownClub} />
      <span className="plank" aria-hidden="true" /><span className="tag">{run ? ROUND_NAMES[run.round] : 'The cup'}</span>
      {run && <span className="cup-dots" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i < run.round ? 'is-done' : ''} />)}</span>}
    </button>
  )
}
/** The end card inside a cup run. */
export function CupEnd({ now, head, why }: { now: Now; head: string; why: string }) {
  const news = now.news!, run = now.memory.cup.run
  return (
    <main className="screen end">
      <div className="slab sheet cup-sheet">
        <p className="reason">{why}</p>
        <h2>{head}</h2>
        {run && <Steps run={run} />}
        <div className="row">
          <Key sign="home" label="Home" cue="back" onPress={() => director.go('title')} />
          <Bar main className="big" sign={news.to === 'next' ? 'next' : 'again'} label={news.to === 'next' ? ROUND_NAMES[news.round] : 'Try again'} onPress={() => director.go('way')} autoFocus />
        </div>
      </div>
    </main>
  )
}
