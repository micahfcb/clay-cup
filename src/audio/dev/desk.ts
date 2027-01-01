/** A button for each cue and place, and a report that renders the real chain faster than real time. Not part of the game. */
import type { Cue, GameId } from '../../contract.ts'
import { EFFECTS, effect, type CueName } from '../effects.ts'
import { createSound } from '../index.ts'
import { Mixer, toBuffer } from '../mixer.ts'
import { Player } from '../player.ts'
import { PLACES, type Place } from '../places.ts'
import { measure, type Numbers } from './measure.ts'

const sound = createSound(), desk = document.querySelector('#desk')!
const section = (title: string) => { const s = document.createElement('section'), h = document.createElement('h2'); h.textContent = title; s.append(h); desk.append(s); return s }
const button = (to: Element, label: string, work: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => { sound.unlock(); work() }; to.append(b) }
const names = Object.keys(EFFECTS) as CueName[], places = Object.keys(PLACES) as Place[]

const cues = section('Cues')
for (const cue of names) button(cues, cue, () => sound.play({ cue } as Cue))
const extra = section('Weight and side')
button(extra, 'small ball lands left', () => sound.play({ cue: 'land', weight: 0.5, pan: -1 }))
button(extra, 'king lands right', () => sound.play({ cue: 'land', weight: 2, pan: 1 }))
button(extra, 'a turn', () => { sound.play({ cue: 'lift' }); setTimeout(() => sound.play({ cue: 'jump' }), 500); setTimeout(() => sound.play({ cue: 'land' }), 900); setTimeout(() => sound.play({ cue: 'squash' }), 1050); setTimeout(() => sound.play({ cue: 'roll' }), 1500) })
button(extra, '60 landings', () => { for (let i = 0; i < 60; i++) setTimeout(() => sound.play({ cue: 'land' }), i * 700) })
const music = section('Music')
for (const place of places) for (const mood of ['calm', 'matchPoint'] as const) button(music, `${place}, ${mood}`, () => sound.music(place as 'menu' | GameId, mood))
button(music, 'silence', () => sound.music(null))
const rest = section('Voice, switches, pause')
button(rest, 'say', () => sound.say('You must jump. Tap the red disc.'))
for (const what of ['music', 'effects', 'voice'] as const) { button(rest, `${what} on`, () => sound.set(what, true)); button(rest, `${what} off`, () => sound.set(what, false)) }
button(rest, 'pause', () => sound.pause(true)); button(rest, 'continue', () => sound.pause(false))

/* ---------- The report ---------- */
const OUT = 48000
/** A fresh limiter needs a moment before it passes sound unchanged. In the game it has run since the first tap. */
const WARM = 0.3
async function render(seconds: number, work: (mixer: Mixer, ctx: OfflineAudioContext) => void): Promise<Float32Array[]> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * OUT), OUT)
  work(new Mixer(ctx), ctx)
  const done = await ctx.startRendering()
  return [done.getChannelData(0), done.getChannelData(1)]
}
type Row = { name: string } & Numbers & { toLanding: number }
export type Report = { rows: Row[]; boost: number; session: Numbers; clicks: string[] }

async function report(): Promise<Report> {
  const rows: Row[] = [], clicks: string[] = []
  // A quiet tone shows what the limiter adds by itself.
  const quiet = await render(1, (mixer, ctx) => { const o = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = 0.01; o.connect(g).connect(mixer.effects); o.start() })
  const boost = Math.max(...quiet[0].subarray(OUT / 2)) / 0.01
  for (const name of names) {
    const all = await Promise.all(Array.from({ length: EFFECTS[name].takes }, (_, t) => { const samples = effect(name, t, 62); return render(samples.length / 32000 + 0.4, (m) => { m.play(toBuffer(samples), { at: WARM, rate: 1, gain: 1 }) }) }))
    const numbers = all.map((c) => measure(c, OUT)), top = numbers.reduce((a, b) => (b.loudest > a.loudest ? b : a))
    for (const c of all) if (Math.abs(c[0][0]) > 0.02 || Math.abs(c[0].at(-1)!) > 0.001) clicks.push(name)
    rows.push({ name, ...top, peak: Math.max(...numbers.map((n) => n.peak)), toLanding: 0 })
  }
  for (const place of places) for (const mood of ['calm', 'matchPoint'] as const) {
    const c = await render(100, (m, ctx) => { const p = new Player(); p.connect(ctx, m.tunes); p.go(place, mood); p.run(true); p.fill(100) })
    rows.push({ name: `${place} ${mood}`, ...measure(c, OUT), toLanding: 0 })
  }
  const landing = rows.find((r) => r.name === 'land')!.loudest
  for (const r of rows) r.toLanding = r.loudest - landing
  // Three minutes of checkers: a move every 3 s, captures, a king, match point music, the end.
  const mix = await render(180, (m, ctx) => {
    const p = new Player(); p.connect(ctx, m.tunes); p.go('checkers', 'matchPoint'); p.run(true); p.fill(180)
    const made = new Map<string, AudioBuffer>(), put = (name: CueName, at: number, t = 0) => { const take = t % EFFECTS[name].takes, id = name + take; if (!made.has(id)) made.set(id, toBuffer(effect(name, take, 62))); m.play(made.get(id)!, { at, rate: 1, gain: 1 }) }
    put('whistleStart', 0.5)
    for (let i = 0; i < 56; i++) {
      const t = 2 + i * 3
      put('lift', t, i); put('land', t + 0.9, i)
      if (i % 4 === 3) { put('jump', t + 0.4, i); put('squash', t + 0.95, i); put('roll', t + 1.3, i) }
      if (i % 12 === 11) { put('crowdOoh', t + 1, i); put('crown', t + 1.2) }
    }
    put('whistleEnd', 171); put('win', 173); put('crowdCheer', 173.2)
  })
  return { rows, boost, session: measure(mix, OUT), clicks }
}
const n = (v: number) => v.toFixed(1).padStart(7)
document.querySelector<HTMLButtonElement>('#measure')!.onclick = async () => {
  const out = document.querySelector('#report')!
  out.textContent = 'Measuring...'
  const r = await report()
  Object.assign(window, { report: r })
  const line = (name: string, v: Numbers, more = '') => `${name.padEnd(22)}${n(v.peak)}${n(v.loudest)}${n(v.whole)}${n(v.loss)}${more}`
  out.textContent = [`${''.padEnd(22)}   peak loudest whole  loss  to landing`, ...r.rows.map((row) => line(row.name, row, n(row.toLanding))), line('session of 3 minutes', r.session), `limiter adds a factor of ${r.boost.toFixed(4)}`, `clicks: ${r.clicks.join(', ') || 'none'}`].join('\n')
}
