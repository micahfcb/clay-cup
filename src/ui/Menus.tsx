/** Title, shelf, setup of a match, and the switches. */
import { useEffect, useRef, useState } from 'react'
import { CLUBS } from '../clubs.ts'
import type { GameId, Level, Side } from '../contract.ts'
import { GAMES } from '../games.ts'
import { buildId } from '../shell.js'
import { director, type Now } from './director.ts'
import { dress } from './kits.ts'
import type { Memory } from './memory.ts'
import { Art, Bar, clubName, Coach, Key, Picture, Sign } from './parts.tsx'
import { GAME_NAMES, LEVEL_NAMES } from './words.ts'

export function Title() {
  const waiting = director.waiting
  return (
    <main className="screen title">
      <h1 aria-label="Clay Cup"><Art name="title" className="lettering" /></h1>
      <div className="title-keys">
        {waiting
          ? <><Bar main className="big" sign="play" label="Continue" onPress={() => director.resume()} autoFocus /><Bar sign="again" label="New match" onPress={() => director.go(GAMES.length > 1 ? 'shelf' : 'setup')} /></>
          : <Bar main className="big" sign="play" label="Play" onPress={() => director.go(GAMES.length > 1 ? 'shelf' : 'setup')} autoFocus />}
      </div>
      <div className="corner top right"><Key sign="settings" label="Settings" className="small" onPress={() => director.openSettings(true)} /></div>
    </main>
  )
}

/** Real boards on a wooden shelf. The next one peeks in from the side. */
export function Shelf({ now }: { now: Now }) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => { row.current?.querySelector<HTMLElement>('[data-last]')?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [])
  const step = (d: number) => row.current?.scrollBy({ left: d * innerHeight * 0.8, behavior: 'smooth' })
  return (
    <main className={`screen shelf ${GAMES.length === 1 ? 'is-single' : ''}`}>
      <div className="corner top left"><Key sign="back" label="Back" cue="back" onPress={() => director.go('title')} /></div>
      <div className="boards" ref={row}>
        {GAMES.map((g) => (
          <button key={g} type="button" className="board" data-last={g === now.game || undefined} onClick={() => { director.cue('pick'); director.pick(g) }}>
            <Picture of={{ board: g, sides: dress(now.memory.last[g]?.clubs ?? ['barcelona', 'realmadrid']) }} size={640} />
            <span className="nameplate">{GAME_NAMES[g]}</span>
          </button>
        ))}
      </div>
      <div className="plank" aria-hidden="true" />
      {GAMES.length > 2 && <><div className="corner side left"><Key sign="back" label="Before" className="small" onPress={() => step(-1)} /></div><div className="corner side right"><Key sign="next" label="After" className="small" onPress={() => step(1)} /></div></>}
    </main>
  )
}

function Team({ seat, side, game, change }: { seat: 0 | 1; side: Side; game: GameId; change: () => void }) {
  return (
    <button type="button" className="team" aria-label={`${clubName(side.club)}. Change the club`} onClick={() => { director.cue('press'); change() }}>
      <Picture of={{ game, kind: 'man', side, seat }} size={420} />
      <span className="club">{clubName(side.club)}</span>
      <span className="change"><Sign name="swap" /></span>
    </button>
  )
}
const LEVELS: Level[] = [1, 2, 3, 4]
export function Setup({ now }: { now: Now }) {
  const [pick, setPick] = useState<0 | 1 | null>(null)
  const s = director.setup, sides = dress(s.clubs), two = s.mode === 'two', learned = (now.memory.learned[now.game] ?? 0) > 0
  return (
    <main className="screen setup" inert={pick !== null}>
      <div className="corner top left"><Key sign="back" label="Back" cue="back" onPress={() => director.go(GAMES.length > 1 ? 'shelf' : 'title')} /></div>
      <h2 className="heading">{GAME_NAMES[now.game]}</h2>
      <div className="bench slab"><Team seat={0} side={sides[0]} game={now.game} change={() => setPick(0)} /></div>
      <div className="mode" role="radiogroup" aria-label="Who plays">
        <button type="button" role="radio" aria-checked={!two} className={`mode-key ${two ? '' : 'is-on'}`} onClick={() => director.choose({ mode: 'computer' })}><Art name="robot" /><span>Computer</span></button>
        <button type="button" role="radio" aria-checked={two} className={`mode-key ${two ? 'is-on' : ''}`} onClick={() => director.choose({ mode: 'two' })}><Art name="people" /><span>Two players</span></button>
      </div>
      <div className="bench slab">
        <Team seat={1} side={sides[1]} game={now.game} change={() => setPick(1)} />
      </div>
      <div className={`levels ${two ? 'is-away' : ''}`} role="radiogroup" aria-label="How strong" inert={two}>
        {LEVELS.map((l) => <button key={l} type="button" role="radio" aria-checked={s.level === l} aria-label={LEVEL_NAMES[l]} className="level" onClick={() => director.choose({ level: l })}><Art name={l <= s.level ? 'whistle-on' : 'whistle'} /></button>)}
        <span className="level-name">{LEVEL_NAMES[s.level]}</span>
      </div>
      <div className={`learn ${learned ? '' : 'is-new'}`}>
        <Coach mood="point" />
        <Bar sign="learn" label="Learn" onPress={() => director.learn()} />
      </div>
      <Bar main className="big go" sign="play" label="Play" onPress={() => director.play()} autoFocus />
      {pick !== null && <Clubs seat={pick} now={now} sides={sides} done={() => setPick(null)} />}
    </main>
  )
}

/** The tray with the discs of all clubs. */
function Clubs({ seat, now, sides, done }: { seat: 0 | 1; now: Now; sides: Side[]; done: () => void }) {
  const clubs = director.setup.clubs
  return (
    <dialog className="cover" ref={(d) => { if (d && !d.open) d.showModal() }} onCancel={(e) => { e.preventDefault(); done() }} onClick={(e) => { if (e.target === e.currentTarget) { director.cue('back'); done() } }}>
      <div className="tray" role="radiogroup" aria-label="Pick a club">
        {CLUBS.map((c) => {
          const next: [string, string] = seat === 0 ? [c.id, clubs[1]] : [clubs[0], c.id], on = clubs[seat] === c.id
          return (
            <button key={c.id} type="button" role="radio" aria-checked={on} className={`pick ${on ? 'is-on' : ''}`} onClick={() => { director.choose({ clubs: next }); done() }}>
              <Picture of={{ game: now.game, kind: 'man', side: on ? sides[seat] : dress(next)[seat], seat }} size={200} />
              <span>{c.name}</span>
            </button>
          )
        })}
      </div>
    </dialog>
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
    <dialog className="cover" ref={(d) => { if (d && !d.open) d.showModal() }} onCancel={(e) => { e.preventDefault(); director.openSettings(false) }} onClick={(e) => { if (e.target === e.currentTarget) director.openSettings(false) }}>
      <div className="slab sheet">
        <Switches memory={now.memory} />
        <Bar main sign="check" label="Done" cue="back" onPress={() => director.openSettings(false)} />
        <p className="build">Build {buildId()}</p>
      </div>
    </dialog>
  )
}
