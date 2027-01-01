/** What lies over the board during a match or a lesson. It stays in the side strips, beside the board. */
import { freshPage } from '../shell.js'
import { useEffect, type CSSProperties, type ReactNode } from 'react'
import type { MatchView, Seat } from '../contract.ts'
import { CupEnd } from './Cups.tsx'
import { director, type Now } from './director.ts'
import { face, SMALL_PLATES } from './faces.ts'
import { field } from './kits.ts'
import { Switches } from './Menus.tsx'
import { Art, Bar, clubName, Coach, Key, open, Picture, Sign, Whistles, type Mood } from './parts.tsx'
import { score } from './score.ts'
import { line } from './words.ts'

const isPerson = (v: MatchView, seat: Seat) => v.seats[seat].player === 'person'

/** A field in the main colour of the side, so that plate and pieces match at once. The side to move is large, in a gold ring, and has the ball. */
function Plate({ v, seat }: { v: MatchView; seat: Seat }) {
  const s = v.seats[seat], on = v.mode !== 'over' && v.turn === seat, robot = s.player !== 'person', { main, second, ink, under } = field(s), count = score(v, seat), rival = (1 - seat) as Seat
  const what = !count ? '' : count.what === 'taken' ? `, ${count.n} taken` : `, ${count.n}${count.of ? ` of ${count.of}` : ''}`
  return (
    <div className={`plate ${on ? 'is-on' : ''} ${on && robot ? 'is-thinking' : ''}`} role="group" aria-label={`${clubName(s.club)}${robot ? ', computer' : ''}${what}${on ? ', to move' : ''}`} aria-current={on || undefined} style={{ '--a': main, '--b': second, '--on-a': ink, '--under': under, '--long': Math.max(...clubName(s.club).split(' ').map((w) => w.length)) } as CSSProperties}>
      <div className="face">
        <span className="medal"><Picture of={face(v.game, s, seat)} size={200} />{robot && <Art name="robot" className="by" />}</span>
        <span className="name">{clubName(s.club)}</span>
        {count && (count.of
          ? <span className="goal">{Array.from({ length: count.of }, (_, i) => <i key={i} className={i < count.n ? 'is-done' : ''} />)}</span>
          : count.what === 'taken' ? count.n > 0 && <span className="count"><Picture of={face(v.game, v.seats[rival], rival)} size={200} /><b key={count.n}>{count.n}</b></span>
          : <span className="count"><b key={count.n}>{count.n}</b></span>)}
      </div>
      {on && <Art name="ball" className="turn" />}
    </div>
  )
}
/** The coach with a few words, in the strip on the left. */
function Say({ mood, children, tone }: { mood: Mood; children: ReactNode; tone?: 'warn' }) {
  return <div className={`say ${tone ?? ''}`} role="status"><Coach mood={mood} /><div className="slab note">{children}</div></div>
}

export function Play({ now }: { now: Now }) {
  const v = now.view
  useEffect(() => {
    let lock: WakeLockSentinel | null = null, here = true
    const hold = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { if (here) lock = l; else void l.release() }, () => {}) }
    hold(); document.addEventListener('visibilitychange', hold)
    return () => { here = false; document.removeEventListener('visibilitychange', hold); void lock?.release() }
  }, [])
  if (now.loading !== null || !v) return <Loading part={now.loading ?? 0} failed={now.failed} />
  const m = director.match!, g = v.game, help = v.mode === 'help', two = v.seats.filter((s) => s.player === 'person').length > 1
  // The short match at the end of a lesson has everything that a match has, until it is won.
  const mine = isPerson(v, v.turn), free = !!v.lesson?.free && v.lesson.state !== 'done', l = free ? null : v.lesson, learned = now.memory.learned[g] ?? []

  let say: ReactNode = null
  if (v.choose) say = <Say mood="talk" key="choose"><b>{line(g, 'promoteAsk')}</b></Say>
  else if (help) {
    const e = v.explain, rules = [...new Set((e?.now ?? []).map((n) => n.rule))].filter((r) => r !== e!.rule).slice(0, 4)
    say = (
      <Say mood={e ? 'point' : 'talk'} key={e ? e.name + e.rule : 'tap'}>
        {e ? <>{e.name !== 'board' && e.name !== g && <b>{line(g, e.name)}</b>}<span>{line(g, e.rule)}</span>{rules.map((r, i) => <em key={r} className={i ? 'way' : ''}>{line(g, r)}</em>)}</> : <b>{line(g, 'tapPiece')}</b>}
      </Say>
    )
  } else if (v.warning) say = <Say mood="think" tone="warn" key="warn"><b>{line(g, v.warning.why === 'stalemate' ? 'drawAhead' : 'lookOut')}</b></Say>
  else if (v.undoAsk !== null) say = <Say mood="talk" key="ask"><b>{clubName(v.seats[v.undoAsk].club)}</b><span>Take it back?</span></Say>
  else if (l) say = (
    <Say mood={l.state === 'done' ? 'cheer' : l.state === 'show' ? 'point' : 'talk'} key={`${l.index}${l.state}`}>
      <b>{l.state === 'done' ? line(g, 'wellDone') : l.state === 'show' ? line(g, 'watch') : l.state === 'again' ? line(g, 'tryAgain') : line(g, l.say)}</b>
      {l.state === 'show' && <span>{line(g, l.say)}</span>}
    </Say>
  )
  else if (v.hint) say = <Say mood="point" key="hint"><b>{line(g, v.hint.why)}</b></Say>
  else if (now.alarm && v.alert) { const [head, rest] = line(g, now.alarm).split('! '); say = <Say mood="point" tone="warn" key="alarm"><b>{rest ? `${head}!` : head}</b>{rest && <span>{rest}</span>}</Say> }
  else if (v.extra) say = <Say mood="cheer" key="extra"><b>{mine ? `${line(g, v.extra.rule)}!` : 'They go again'}</b></Say>
  else if (free && !v.canUndo && !v.busy) say = <Say mood="talk" key="free"><b>{line(g, v.lesson!.state === 'again' ? 'tryAgain' : v.lesson!.say)}</b></Say>
  else if (v.mode === 'over' && v.result) say = <Say mood="think" key="over"><b>{line(g, v.result.why)}</b></Say>

  // Two seats: left and right. Around the table: 0 near, 1 left, 2 far, 3 right, so 1 stands over 0, and 2 over 3.
  // In dominoes the table turns to the person who plays, and the plates turn with it.
  const n = v.seats.length, near = g === 'dominoes' ? (v.viewer ?? 0) : 0, turned = (seats: number[]) => seats.map((s) => ((s + near) % n) as Seat)
  const left = turned(n > 2 ? [1, 0] : [0]), right = turned(n > 3 ? [2, 3] : n > 2 ? [2] : [1]), small = SMALL_PLATES.includes(g) ? 'is-small' : ''
  const ask = v.warning || v.undoAsk !== null
  return (
    <main className={`play ${now.ended ? 'is-over' : ''} ${small || g === 'morris' ? 'has-small' : ''} ${g === 'mancala' ? 'has-top' : g === 'morris' ? 'has-deck' : ''} ${say ? 'is-talking' : ''} ${help ? 'is-help' : ask ? 'is-asking' : l ? 'is-task' : ''}`} inert={now.paused || now.ended}>
      {!l && <div className={`corner top left plates ${small}`}>{left.map((s) => <Plate key={s} v={v} seat={s} />)}</div>}
      {!l && <div className={`corner top right plates ${small}`}>{right.map((s) => <Plate key={s} v={v} seat={s} />)}</div>}
      {l && <div className="corner top right pips" aria-label={`Lesson ${l.index + 1} of ${l.count}`}>{Array.from({ length: l.count }, (_, i) => <i key={i} className={(i === l.index ? l.state === 'done' : learned.includes(i)) ? 'is-done' : i === l.index ? 'is-now' : ''} />)}</div>}
      {say}
      {v.choose && (
        <div className="slab choice" role="group" aria-label={line(g, 'promoteAsk')}>
          {v.choose.kinds.map((kind, i) => <button key={kind} type="button" className="pick" autoFocus={!i} aria-label={line(g, kind)} onClick={() => { director.cue('pick'); m.pick(kind) }}><Picture of={{ game: g, kind, side: v.seats[v.turn], seat: v.turn }} size={300} /><span>{line(g, kind)}</span></button>)}
        </div>
      )}
      <div className="corner bottom left keys">
        {help ? null : ask ? (
          v.warning
            ? <><Key main sign="undo" label="Take it back" onPress={() => m.undo()} /><Key sign="check" label="Keep it" onPress={() => m.keepMove()} /></>
            : <><Key main sign="check" label="Yes, take it back" onPress={() => m.agreeUndo(true)} /><Key sign="cross" label="No" cue="back" onPress={() => m.agreeUndo(false)} /></>
        ) : l ? <Key sign="again" label="Show it again" onPress={() => m.repeatLesson()} />
          : <><Key sign="hint" label="Hint" disabled={!mine || v.busy || v.mode === 'over'} on={v.hint ? true : undefined} onPress={() => m.hint()} /><Key sign="undo" label="Take back" disabled={!v.canUndo || (now.inCup && v.mode === 'over')} onPress={() => m.undo()} /></>}
      </div>
      <div className="corner bottom right keys">
        {help ? <Key main sign="check" label="Back to the match" cue="back" onPress={() => m.help(false)} autoFocus />
          : l?.state === 'done'
            ? <><Key sign="home" label="Stop learning" cue="back" onPress={() => director.go('lessons')} />{l.index + 1 < l.count ? <Key main sign="next" label="Next lesson" onPress={() => m.nextLesson()} autoFocus /> : <Key main sign="play" label="Play a match" onPress={() => (now.inCup ? director.go('way') : director.play())} autoFocus />}</>
            : <><Key sign="pause" label="Pause" onPress={() => director.pause(true)} />{l ? <Key sign="next" label="Skip this lesson" disabled={l.index + 1 >= l.count} onPress={() => m.nextLesson()} /> : <Key sign="help" label="How does it move?" onPress={() => m.help(true)} />}</>}
      </div>
      {v.viewer === null && !now.ended && v.mode === 'play' && two && (
        <div className="curtain"><div className="slab sheet"><Picture of={face(g, v.seats[v.turn], v.turn)} size={200} /><h2>{clubName(v.seats[v.turn].club)}</h2><Bar main sign="check" label="I am here" onPress={() => m.openCurtain()} autoFocus /></div></div>
      )}
    </main>
  )
}

export function Loading({ part, failed }: { part: number; failed?: boolean }) {
  return (
    <main className="screen loading">
      {failed
        ? <div className="slab sheet"><Coach mood="think" /><h2>That did not work</h2><Bar main sign="again" label="Try again" onPress={freshPage} /><Bar sign="home" label="Home" cue="back" onPress={() => director.go('title')} /></div>
        : <div className="track" role="progressbar" aria-valuenow={Math.round(part * 100)} aria-label="Loading"><div className="runner" style={{ transform: `translateX(${part * 100}%)` }}><Art name="ball" /></div><div className="plank" /></div>}
    </main>
  )
}

export function Pause({ now }: { now: Now }) {
  const lesson = now.view?.lesson
  return (
    <dialog className="cover" ref={open} onCancel={(e) => { e.preventDefault(); director.pause(false) }}>
      <div className="slab sheet pause">
        <div className="row"><Bar main className="big" sign="play" label="Continue" onPress={() => director.pause(false)} autoFocus /></div>
        <div className="row">
          {!lesson && (now.inCup ? <Bar sign="swap" label="Other game" onPress={() => director.otherGame()} /> : <Bar sign="again" label="New match" onPress={() => director.again()} />)}
          <Bar sign="home" label={lesson ? 'Stop' : 'Home'} cue="back" onPress={() => director.go(lesson ? 'lessons' : 'title')} />
        </div>
        <Switches memory={now.memory} flip />
      </div>
    </dialog>
  )
}

export function End({ now }: { now: Now }) {
  const v = now.view!, r = v.result!, winner = r.winners[0], draw = winner === undefined, person = v.seats.find((s) => s.player !== 'person')
  const level = person && person.player !== 'person' ? person.player : null
  const won = !draw && isPerson(v, winner)
  const head = draw ? 'A draw' : level ? (won ? 'You win!' : `${clubName(v.seats[winner].club)} wins`) : `${clubName(v.seats[winner].club)} wins!`
  if (now.news) return <CupEnd now={now} head={head} why={line(v.game, r.why)} />
  const other = v.offer && level ? ((v.offer === 'up' ? level + 1 : level - 1) as 1 | 2 | 3 | 4) : null
  return (
    <main className="screen end">
      <div className="slab sheet">
        <div className="end-picture">{draw ? <Art name="shake" /> : <><Picture of={face(v.game, v.seats[winner], winner, true)} size={420} /><Coach mood={won ? 'cheer' : 'talk'} /></>}</div>
        <div className="end-text">
          <p className="reason">{line(v.game, r.why)}</p>
          <h2>{head}</h2>
          <Bar main className="big" sign="again" label="Again" onPress={() => director.again()} autoFocus />
          <div className="row">
            {other && <Bar label={v.offer === 'up' ? 'Try a stronger one' : 'Try an easier one'} onPress={() => director.again(other)}><Sign name={v.offer === 'up' ? 'up' : 'down'} /><Whistles level={other} /></Bar>}
            <Key sign="home" label="Home" cue="back" onPress={() => director.go('title')} />
          </div>
        </div>
      </div>
    </main>
  )
}
