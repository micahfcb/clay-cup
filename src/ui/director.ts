/**
 * Runs the app: which screen is open, and the store, stage, match and sound behind it.
 * React only draws `director.now`. Everything else happens here, outside of React.
 */
import { GAMES } from '../games.ts'
import { club as clubOf } from '../clubs.ts'
import type { Cue, GameId, Level, Match, MatchView, Seat, Sound, Stage } from '../contract.ts'
import { canContinue, createMatch, type SavedMatch } from '../match/index.ts'
import { createSound } from '../audio/index.ts'
import { loadGame } from '../sim/index.ts'
import { createStore } from '../store.js'
import { dress } from './kits.ts'
import { clean, FRESH, SETUP, type Memory, type Setup, type Team } from './memory.ts'
import { said } from './words.ts'

export type Screen = 'title' | 'shelf' | 'setup' | 'lessons' | 'play'
/** The games on the shelf. In development, `?games=checkers,chess` shows others. */
const asked = import.meta.env?.DEV ? new URLSearchParams(location.search).get('games') : null
export const games: GameId[] = asked ? (asked.split(',') as GameId[]) : GAMES
export type Now = {
  screen: Screen; game: GameId; memory: Memory
  /** 0 to 1 while a ground is made ready, otherwise null. */
  loading: number | null
  failed: boolean
  view: MatchView | null
  paused: boolean; settings: boolean
  /** The end screen opens a moment after the end, so that the board can show why. */
  ended: boolean
  /** What a person must know before the move, such as check. */
  alarm: string | null
  stageReady: boolean
}
const store = createStore(FRESH, { validate: clean as (s: unknown) => Memory })

class Director {
  now: Now
  stage: Stage | null = null
  sound: Sound = createSound()
  match: Match | null = null
  private listeners = new Set<() => void>()
  private leave: (() => void)[] = []
  private timers: ReturnType<typeof setTimeout>[] = []
  /** Goes up with each opening and closing of a match, so that a late one is dropped. */
  private visit = 0
  private spoken = ''
  /** How often the rule about jumping was said in this match. Twice is enough. */
  private reminded = 0
  private stagePromise: Promise<Stage> | null = null

  constructor() {
    const memory = store.load() as Memory
    const game = memory.game && games.includes(memory.game) ? memory.game : games[0]
    this.now = { screen: 'title', game, memory, loading: null, failed: false, view: null, paused: false, settings: false, ended: false, alarm: null, stageReady: false }
    for (const k of ['music', 'effects', 'voice'] as const) this.sound.set(k, memory.settings[k])
  }
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f) } }
  get = () => this.now
  private set(part: Partial<Now>) { this.now = { ...this.now, ...part }; for (const f of this.listeners) f() }
  private remember(part: Partial<Memory>) { const memory = { ...this.now.memory, ...part }; this.set({ memory }); store.save(memory) }

  /* ---------- Start ---------- */
  begin(canvas: HTMLCanvasElement, make: (canvas: HTMLCanvasElement) => Promise<Stage>) {
    if (this.stagePromise) return
    const unlock = () => this.sound.unlock()
    addEventListener('pointerup', unlock, { capture: true }); addEventListener('keydown', unlock, { capture: true })
    this.sound.music('menu')
    this.stagePromise = make(canvas).then((stage) => {
      this.stage = stage
      stage.onSound = (cue) => this.sound.play(cue)
      const calm = matchMedia('(prefers-reduced-motion: reduce)'), set = () => { stage.settings.reducedMotion = calm.matches }
      set(); calm.addEventListener('change', set)
      stage.settings.flip = this.now.memory.settings.flip
      this.classic(stage)
      if (this.now.screen !== 'play') stage.look(this.now.screen === 'lessons' ? 'setup' : this.now.screen)
      this.set({ stageReady: true })
      return stage
    })
    this.stagePromise.catch((e) => { console.error(e); this.set({ failed: true }) })
  }
  cue(cue: Cue['cue']) { this.sound.play({ cue } as Cue) }
  say(key: string, always = false) {
    if (!always && this.spoken === key) return
    this.spoken = key
    const text = said(this.now.game, key)
    if (text) this.sound.say(text)
  }

  /* ---------- Ways through the menus ---------- */
  go(screen: Exclude<Screen, 'play'>) {
    this.closeMatch()
    if (screen === 'shelf' && games.length === 1) screen = this.now.screen === 'setup' ? 'title' : 'setup'
    this.set({ screen, paused: false, settings: false, ended: false, view: null, loading: null, alarm: null })
    this.stage?.look(screen === 'lessons' ? 'setup' : screen)
    this.sound.music('menu')
  }
  pick(game: GameId) { this.remember({ game }); this.set({ game }); this.go('setup') }
  get setup(): Setup { return this.now.memory.last[this.now.game] ?? SETUP }
  setTeam(seat: number, part: Partial<Team>) { this.choose({ teams: this.setup.teams.map((t, i) => (i === seat ? { ...t, ...part } : t)) }) }
  /** `set` of the chess pieces. The stage reads it when it opens chess or draws a picture. */
  private classic(stage: Stage) { stage.settings.classic = this.now.memory.settings.classic }
  choose(part: Partial<Setup>) { this.cue('pick'); this.remember({ last: { ...this.now.memory.last, [this.now.game]: { ...this.setup, ...part } } }) }
  /** The match that waits to be continued. */
  get waiting(): SavedMatch | null { const s = this.now.memory.saved[this.now.game]; return canContinue(s) ? s! : null }

  /* ---------- A match or a lesson ---------- */
  play() { void this.open({}) }
  resume() { void this.open({ resume: true }) }
  learn(index: number) { void this.open({ lesson: index }) }

  private async open(how: { resume?: boolean; lesson?: number }) {
    this.closeMatch()
    const visit = this.visit, { game: id, memory } = this.now, setup = this.setup, saved = memory.saved[id] ?? null, lesson = how.lesson ?? null
    this.set({ screen: 'play', loading: 0, failed: false, view: null, alarm: null, paused: false, settings: false, ended: false })
    try {
      const [stage, game] = await Promise.all([this.stagePromise!, loadGame(id)])
      const level: Level = setup.level, dressed = dress(setup.teams.slice(0, lesson === null ? 4 : 2).map((t) => t.club))
      const seats = how.resume && saved ? saved.seats : dressed.map((s, i) => ({ ...s, player: i === 0 || (setup.teams[i].person && lesson === null) ? ('person' as const) : level }))
      await stage.open(id, seats.map(({ club, away }) => ({ club, away })), (part) => { if (visit === this.visit) this.set({ loading: part }) })
      if (visit !== this.visit) return
      stage.settings.flip = memory.settings.flip
      const match = createMatch({
        game, seats, lesson, saved, fresh: !how.resume,
        save: (data) => this.remember({ saved: { ...this.now.memory.saved, [id]: data } }),
      })
      this.match = match
      this.leave.push(stage.follow(match), match.on((e) => {
        if (e.type === 'view') this.seen(e.view)
        else if (e.type === 'turn') { if (match.view.seats[e.seat].player === 'person' && match.view.seats.filter((s) => s.player === 'person').length > 1) this.cue('turn') }
        else if (e.type === 'over') this.over()
      }))
      stage.look('play')
      this.set({ loading: null })
      this.seen(match.view)
      this.sound.music(id)
      if (lesson === null) this.cue('whistleStart')
      if (match.view.mode === 'over') this.over()
    } catch (e) {
      console.error(e)
      if (visit === this.visit) this.set({ failed: true })
    }
  }
  private closeMatch() {
    this.visit++
    for (const t of this.timers.splice(0)) clearTimeout(t)
    this.match?.stop(); this.match = null
    for (const f of this.leave.splice(0)) f()
    this.spoken = ''; this.reminded = 0
    this.sound.pause(false)
  }
  /** A new view: draw it, and say what is new. */
  private seen(view: MatchView) {
    const old = this.now.view
    this.set({ view, ...(view.mode !== 'over' && this.now.ended ? { ended: false } : {}) })
    if (this.now.loading !== null) return
    if (old?.mode === 'over' && view.mode === 'play') { this.stage?.look('play'); this.cue('whistleStart') }
    if (view.hint && !old?.hint && !view.lesson) { this.cue('hint'); this.say(view.hint.why, true) }
    // Help closes the alert for a moment. When it comes back for the same move, it is not said again.
    const alert = view.lesson ? null : view.alert
    if (!alert) { if (this.now.alarm && view.mode !== 'help') this.set({ alarm: null }) }
    else if (!this.now.alarm) {
      const check = alert.rule === 'check'
      if (check || this.reminded++ < 2) { this.set({ alarm: alert.rule }); if (check) this.cue('warn'); this.say(alert.rule, true) }
    }
    if (view.warning && !old?.warning) { this.cue('warn'); this.say('lookOut', true) }
    if (view.choose && !old?.choose) { this.cue('crowdOoh'); this.say('promoteAsk', true) }
    if (view.mode === 'help') {
      if (old?.mode !== 'help') { this.cue('help'); if (!view.explain) this.say('tapPiece', true) }
      if (view.explain && (view.explain !== old?.explain)) {
        const g = view.game, e = view.explain
        this.sound.say([...new Set([e.name, e.rule, ...(e.now ?? []).map((n) => n.rule)])].map((k) => said(g, k)).join(' '))
      }
    }
    const l = view.lesson, o = old?.lesson
    if (l && view.mode !== 'help' && (!o || l.index !== o.index || l.state !== o.state || l.task !== o.task || l.say !== o.say)) {
      if (l.state === 'done') {
        this.cue('lessonDone'); this.sound.say(said(view.game, 'wellDone'))
        const done = this.now.memory.learned[view.game] ?? []
        if (!done.includes(l.index)) this.remember({ learned: { ...this.now.memory.learned, [view.game]: [...done, l.index] } })
      } else if (!o || l.index !== o.index || l.say !== o.say) this.sound.say(said(view.game, l.say))
      // A tap during the demonstration starts the try at once. The coach then ends his rule first.
      else if (l.state === 'try' && globalThis.speechSynthesis?.speaking) { /* He still speaks. */ }
      else if (l.state === 'try') this.sound.say(said(view.game, 'tryIt'))
      else if (l.state === 'again') this.sound.say(said(view.game, 'tryAgain'))
    }
    if (view.mode === 'play' && !l) {
      const left = view.seats.map((_, seat) => view.pieces.filter((p) => p.seat === seat).length)
      this.sound.music(view.game, view.game === 'checkers' && Math.min(...left) <= 3 ? 'matchPoint' : 'calm')
    }
  }
  private over() {
    const view = this.match?.view, r = view?.result, visit = this.visit
    if (!view || !r || view.lesson) return
    this.cue('whistleEnd')
    const people = view.seats.map((s, i) => (s.player === 'person' ? i : -1)).filter((i) => i >= 0) as Seat[]
    const won = r.winners.some((w) => people.includes(w)), robot = people.length < view.seats.length
    this.timers.push(
      setTimeout(() => {
        this.cue(!r.winners.length ? 'draw' : won ? 'win' : 'loss'); if (won) this.cue('crowdCheer')
        const head = !r.winners.length ? 'It is a draw.' : !robot ? `${clubOf(view.seats[r.winners[0]].club).name} wins!` : won ? 'You win!' : 'They win this time.', why = said(view.game, r.why)
        this.sound.say([head, r.winners.length || !why.includes('draw') ? why : '', !won && robot && r.winners.length ? 'Play again?' : ''].filter(Boolean).join(' '))
      }, 700),
      // First the winning line in its glow, and the dance of the winners. Then the card.
      setTimeout(() => { if (visit !== this.visit || this.match?.view.mode !== 'over') return; this.stage?.look('over'); this.sound.music('menu'); this.set({ ended: true }) }, 3800),
    )
  }
  again(level?: Level) {
    for (const t of this.timers.splice(0)) clearTimeout(t)
    if (level) this.choose({ level })
    this.reminded = 0
    this.set({ ended: false, paused: false, alarm: null })
    this.sound.pause(false)
    this.stage?.look('play')
    this.match?.again(level)
    if (this.match && !this.match.view.lesson) this.cue('whistleStart')
  }
  pause(on: boolean) { this.set({ paused: on }); this.sound.pause(on) }
  openSettings(on: boolean) { this.set({ settings: on }) }
  toggle(what: keyof Memory['settings']) {
    const settings = { ...this.now.memory.settings, [what]: !this.now.memory.settings[what] }
    this.remember({ settings })
    if (what === 'flip') { if (this.stage) this.stage.settings.flip = settings.flip } else if (what === 'classic') { if (this.stage) this.classic(this.stage) } else this.sound.set(what, settings[what])
    this.cue('pick')
  }
  /** Arrow keys walk through the pieces that can move, Enter goes to the first place, 1 to 9 to the others. */
  key(k: string): boolean {
    const m = this.match, v = m?.view
    if (!m || !v || this.now.paused || this.now.ended || this.now.loading !== null) return false
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      if (!v.from.length) return false
      const held = v.pieces.find((p) => p.id === v.held)?.cell, i = held === undefined ? -1 : v.from.indexOf(held), n = v.from.length
      m.tap(v.from[k === 'ArrowRight' ? (i + 1) % n : (i + n - (i < 0 ? 0 : 1)) % n]); return true
    }
    const n = k === 'Enter' ? 0 : /^[1-9]$/.test(k) ? Number(k) - 1 : -1
    if (n < 0 || !v.to[n]) return false
    m.tap([...v.to].sort((a, b) => (a.cell % 8) - (b.cell % 8))[n].cell); return true
  }
}
export const director = new Director()
