/** Title, shelf, setup of a match, and the switches. */
import { file } from '../files.ts'
import { useEffect, useRef, useState } from 'react'
import { CLUBS } from '../clubs.ts'
import type { Level, Seat, Side, Subject } from '../contract.ts'
import { buildId } from '../shell.js'
import { loadGame } from '../sim/index.ts'
import { director, games, type Now } from './director.ts'
import { face, lessonFace, SEATS } from './faces.ts'
import { dress } from './kits.ts'
import type { Memory } from './memory.ts'
import { Art, Bar, clubName, Coach, Key, open, Picture, Sign } from './parts.tsx'
import { GAME_NAMES, LEVEL_NAMES, line } from './words.ts'

const withGames = () => director.go(games.length > 1 ? 'shelf' : 'setup')
export function Title({ now }: { now: Now }) {
  const waiting = director.waiting, many = games.length > 1, last = many && now.memory.game === now.game ? now.game : null
  return (
    <main className="screen title">
      <h1 aria-label="Clay Cup"><Art name="title" className="lettering" /></h1>
      <div className="title-keys">
        {waiting
          ? <><Bar main className="big" sign="play" label="Continue" onPress={() => director.resume()} autoFocus /><Bar sign={many ? undefined : 'again'} label={many ? 'All games' : 'New match'} onPress={withGames} /></>
          : <><Bar main className="big" sign="play" label="Play" onPress={withGames} autoFocus />{last && <Bar sign="again" label={GAME_NAMES[last]} onPress={() => director.go('setup')} />}</>}
      </div>
      <div className="corner top right"><Key sign="settings" label="Settings" className="small" onPress={() => director.openSettings(true)} /></div>
    </main>
  )
}

/** Real boards on a wooden shelf. When there are more than fit, the next one peeks in from the side. */
export function Shelf({ now }: { now: Now }) {
  const row = useRef<HTMLDivElement>(null), [more, setMore] = useState<[boolean, boolean]>([false, false])
  const look = () => { const r = row.current; if (r) setMore([r.scrollLeft > 8, r.scrollLeft + r.clientWidth < r.scrollWidth - 8]) }
  useEffect(() => {
    const r = row.current, one = r?.querySelector<HTMLElement>('[data-last]')
    if (r && one) { r.scrollLeft = one.offsetLeft + one.offsetWidth / 2 - r.clientWidth / 2; one.focus({ preventScroll: true }) }
    look(); addEventListener('resize', look)
    return () => removeEventListener('resize', look)
  }, [])
  const step = (d: number) => row.current?.scrollBy({ left: d * innerHeight * 1.24, behavior: 'smooth' })
  return (
    <main className={`screen shelf ${games.length < 3 ? 'is-few' : ''}`}>
      <div className="plank" aria-hidden="true" />
      <div className="boards" ref={row} onScroll={look}>
        {games.map((g) => (
          <button key={g} type="button" className="board" data-last={g === now.game || undefined} onClick={() => { director.cue('pick'); director.pick(g) }}>
            <img className="board-picture" src={file(`ui/boards/${g}.webp`)} alt="" draggable={false} onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
            <span className="nameplate">{GAME_NAMES[g]}</span>
          </button>
        ))}
      </div>
      <div className="corner top left"><Key sign="back" label="Back" cue="back" onPress={() => director.go('title')} /></div>
      {more[0] && <div className="corner side left"><Key sign="back" label="Games before" className="small" onPress={() => step(-1)} /></div>}
      {more[1] && <div className="corner side right"><Key sign="next" label="More games" className="small" onPress={() => step(1)} /></div>}
    </main>
  )
}

const LEVELS: Level[] = [1, 2, 3, 4]
/** One side of the match: its piece in the kit, and its name. In games for up to four teams it also says who plays. */
function Bench({ seat, side, now, change, many }: { seat: Seat; side: Side; now: Now; change: () => void; many: boolean }) {
  const team = director.setup.teams[seat]
  return (
    <div className="bench slab">
      <button type="button" className="team" aria-label={`${clubName(side.club)}. Change the club`} onClick={() => { director.cue('press'); change() }}>
        <Picture of={face(now.game, side, seat)} size={420} />
        <span className="club">{clubName(side.club)}</span>
        <span className="change"><Sign name="swap" /></span>
      </button>
      {many && (seat === 0 ? <div className="player"><Art name="person" /></div> : (
        <button type="button" className="player" aria-label={team.person ? 'A person plays. Change to the computer' : 'The computer plays. Change to a person'} onClick={() => { director.cue('pick'); director.setTeam(seat, { person: !team.person }) }}><Art name={team.person ? 'person' : 'robot'} /><Sign name="swap" /></button>
      ))}
      {many && seat > 1 && seat === director.setup.teams.length - 1 && <div className="leave"><Key sign="cross" label="One team less" cue="back" onPress={() => director.choose({ teams: director.setup.teams.slice(0, -1) })} /></div>}
    </div>
  )
}
export function Setup({ now }: { now: Now }) {
  const [pick, setPick] = useState<Seat | null>(null)
  const s = director.setup, sides = dress(s.teams.map((t) => t.club)), most = SEATS[now.game] ?? 2, many = most > 2, two = s.teams[1].person, alone = s.teams.every((t) => t.person)
  const benches = sides.map((side, i) => <Bench key={i} seat={i as Seat} side={side} now={now} change={() => setPick(i as Seat)} many={many} />)
  const add = () => { const free = CLUBS.find((c) => dress([...s.teams.map((t) => t.club), c.id]).every((x) => !x.away) && !s.teams.some((t) => t.club === c.id)) ?? CLUBS[5]; director.choose({ teams: [...s.teams, { club: free.id, person: false }] }) }
  return (
    <main className={`screen setup ${many ? 'is-many' : ''}`}>
      <div className="corner top left"><Key sign="back" label="Back" cue="back" onPress={() => director.go(games.length > 1 ? 'shelf' : 'title')} /></div>
      <h2 className="heading">{GAME_NAMES[now.game]}</h2>
      {many
        ? <div className="benches">{benches}{s.teams.length < most && <div className="add"><Key sign="plus" label="One more team" cue="pick" onPress={add} /></div>}</div>
        : <>
          {benches[0]}
          <div className="mode" role="radiogroup" aria-label="Who plays">
            <button type="button" role="radio" aria-checked={!two} className={`mode-key ${two ? '' : 'is-on'}`} onClick={() => director.setTeam(1, { person: false })}><Art name="robot" /><span>Computer</span></button>
            <button type="button" role="radio" aria-checked={two} className={`mode-key ${two ? 'is-on' : ''}`} onClick={() => director.setTeam(1, { person: true })}><Art name="people" /><span>Two players</span></button>
          </div>
          {benches[1]}
        </>}
      {now.game === 'chess' && (
        <div className="set" role="radiogroup" aria-label="Pieces">
          {[false, true].map((classic) => <button key={String(classic)} type="button" role="radio" aria-checked={now.memory.settings.classic === classic} className={`set-key ${now.memory.settings.classic === classic ? 'is-on' : ''}`} onClick={() => { if (now.memory.settings.classic !== classic) director.toggle('classic') }}>{classic ? 'Classic' : 'Players'}</button>)}
        </div>
      )}
      <div className={`levels ${alone ? 'is-away' : ''}`} role="radiogroup" aria-label="How strong" inert={alone}>
        {LEVELS.map((l) => <button key={l} type="button" role="radio" aria-checked={s.level === l} aria-label={LEVEL_NAMES[l]} className="level" onClick={() => director.choose({ level: l })}><Art name={l <= s.level ? 'whistle-on' : 'whistle'} /></button>)}
        <span className="level-name">{LEVEL_NAMES[s.level]}</span>
      </div>
      <div className="learn">
        <Coach mood="point" />
        <Bar sign="learn" label="Learn" onPress={() => director.go('lessons')} />
      </div>
      {director.waiting && <div className="wait"><Bar sign="next" label="Continue" onPress={() => director.resume()} /></div>}
      <Bar main className="big go" sign="play" label="Play" onPress={() => director.play()} autoFocus />
      {pick !== null && <Clubs seat={pick} now={now} done={() => setPick(null)} />}
    </main>
  )
}

/** The tray with the pieces of all clubs. */
function Clubs({ seat, now, done }: { seat: Seat; now: Now; done: () => void }) {
  const clubs = director.setup.teams.map((t) => t.club)
  return (
    <dialog className="cover" ref={open} onCancel={(e) => { e.preventDefault(); done() }} onClick={(e) => { if (e.target === e.currentTarget) { director.cue('back'); done() } }}>
      <div className="tray" role="radiogroup" aria-label="Pick a club">
        {CLUBS.map((c) => {
          const on = clubs[seat] === c.id, side = dress(clubs.map((x, i) => (i === seat ? c.id : x)))[seat]
          return (
            <button key={c.id} type="button" role="radio" aria-checked={on} className={`pick ${on ? 'is-on' : ''}`} onClick={() => { director.setTeam(seat, { club: c.id }); done() }}>
              <Picture of={face(now.game, side, seat)} size={200} />
              <span>{c.name}</span>
            </button>
          )
        })}
      </div>
    </dialog>
  )
}

/** All lessons of a game on a tray. A ball lies on those that are done, and the next one is lit. */
export function Lessons({ now }: { now: Now }) {
  const [found, setFound] = useState<{ title: string; of: Subject }[]>([]), titles = found.map((l) => l.title)
  useEffect(() => { let here = true; void loadGame(now.game).then((g) => { if (here) setFound(g.lessons.map((l) => ({ title: l.title, of: lessonFace(g, l, dress(director.setup.teams.map((t) => t.club))) }))) }); return () => { here = false } }, [now.game])
  const done = now.memory.learned[now.game] ?? [], next = titles.findIndex((_, i) => !done.includes(i))
  return (
    <main className="screen lessons">
      <div className="corner top left"><Key sign="back" label="Back" cue="back" onPress={() => director.go('setup')} /></div>
      <h2 className="heading">{GAME_NAMES[now.game]}</h2>
      {titles.length > 0 && (
        <div className={`tray ${titles.length > 8 ? 'is-long' : titles.length === 4 ? 'is-four' : ''}`}>
          {titles.map((t, i) => (
            <button key={t} type="button" className={`lesson ${i === next ? 'is-next' : ''}`} autoFocus={i === Math.max(next, 0)} aria-label={`Lesson ${i + 1}: ${line(now.game, t)}${done.includes(i) ? ', done' : ''}`} onClick={() => { director.cue('pick'); director.learn(i) }}>
              <Picture of={found[i].of} size={240} className={'pieces' in found[i].of ? 'is-close' : ''} />
              <b>{i + 1}</b>
              {done.includes(i) && <Art name="ball" className="is-done" />}
              <span>{line(now.game, t)}</span>
            </button>
          ))}
        </div>
      )}
      <Coach mood={next < 0 ? 'cheer' : 'point'} />
    </main>
  )
}

/** The three switches for sound, the same in pause and in the settings. */
export function Switches({ memory, flip }: { memory: Memory; flip?: boolean }) {
  const s = memory.settings
  return (
    <div className="switches">
      {([['music', 'Music'], ['effects', 'Sounds'], ['voice', 'Voice']] as const).map(([k, label]) => <div key={k}><Key sign={k} label={label} on={s[k]} off={!s[k]} onPress={() => director.toggle(k)} /><span>{label}</span></div>)}
      {flip && <div><Key sign="turn" label="Turn the board" on={s.flip} onPress={() => director.toggle('flip')} /><span>Turn board</span></div>}
    </div>
  )
}
export function Settings({ now }: { now: Now }) {
  return (
    <dialog className="cover" ref={open} onCancel={(e) => { e.preventDefault(); director.openSettings(false) }} onClick={(e) => { if (e.target === e.currentTarget) director.openSettings(false) }}>
      <div className="slab sheet">
        <Switches memory={now.memory} />
        <Bar main sign="check" label="Done" cue="back" onPress={() => director.openSettings(false)} />
        <p className="build">Build {buildId()}</p>
      </div>
    </dialog>
  )
}
