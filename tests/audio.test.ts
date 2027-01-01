import assert from 'node:assert/strict'
import { test } from 'node:test'
import { measure } from '../src/audio/dev/measure.ts'
import { EFFECTS, effect, takeId, tonicOf, type CueName } from '../src/audio/effects.ts'
import { barCount, barNotes, barsOf, barSeconds, catchUp, chord, degree, samplesFor, sampleId, type Piece } from '../src/audio/music.ts'
import { PLACES, pieceOf } from '../src/audio/places.ts'
import { chooseVoice, heavy, makeRoom, MOST, musicLevel, nextTake, shouldRun, type VoiceLike } from '../src/audio/rules.ts'

const names = Object.keys(EFFECTS) as CueName[]
const loudest = (name: CueName, take = 0, key = 62) => measure([effect(name, take, key)], 32000).loudest

test('every take is a clean sound that starts and ends in silence', () => {
  for (const name of names) for (let t = 0; t < EFFECTS[name].takes; t++) {
    const s = effect(name, t, 62), { peak } = measure([s], 32000)
    assert.ok(s.every(Number.isFinite), name)
    assert.ok(Math.abs(peak - EFFECTS[name].peak) < 0.1, `${name} peaks at ${peak}`)
    assert.ok(Math.abs(s[0]) < 0.03 && Math.abs(s[s.length - 1]) < 0.001, `${name} clicks`)
  }
})
test('what repeats has takes that differ, and the same take is always the same', () => {
  for (const name of ['lift', 'land', 'jump', 'squash'] as const) {
    assert.ok(EFFECTS[name].takes >= 3)
    const a = effect(name, 0, 62), b = effect(name, 1, 62)
    assert.ok(a.some((v, i) => Math.abs(v - b[i]) > 0.05))
    assert.deepEqual(a, effect(name, 0, 62))
  }
})
test('landing leads: nothing but the win and the whistle is over 6 dB louder', () => {
  const land = loudest('land')
  for (const name of names) if (!['win', 'whistleStart', 'whistleEnd'].includes(name)) assert.ok(loudest(name) - land < 6, name)
  assert.ok(measure([effect('land', 0, 62)], 32000).loss < 5, 'a small speaker keeps the landing')
})
test('tuned effects follow the key and stay in the range of a small speaker', () => {
  for (let key = 40; key < 90; key++) { assert.ok(tonicOf(key) >= 66 && tonicOf(key) < 78); assert.equal((tonicOf(key) - key) % 12 === 0, true) }
  assert.notEqual(takeId('win', 0, 62), takeId('win', 0, 67))
  assert.equal(takeId('win', 0, 62), takeId('win', 0, 74))
  assert.equal(takeId('land', 0, 62), takeId('land', 0, 67))
})

for (const [place, piece] of Object.entries(PLACES) as [string, Piece][]) {
  const bars = barCount(piece), long = barSeconds(piece)
  test(`${place}: the data is complete`, () => {
    for (const [section, parts] of piece.form) { assert.ok(piece.sections[section], section); for (const p of parts.split(' ')) assert.ok(piece.parts[p] && !piece.parts[p].late, p) }
    for (const s of Object.values(piece.sections)) if (s.tune) {
      assert.equal(s.tune.split('|').length, barsOf(s))
      assert.equal(new Set(s.tune.split('|').map((b) => b.trim().split(/\s+/).length)).size, 1)
    }
  })
  test(`${place}: at least 90 seconds before it repeats, and the next round is not the same`, () => {
    assert.ok(bars * long >= 90)
    const text = (from: number) => JSON.stringify(Array.from({ length: bars }, (_, i) => barNotes(piece, from + i)))
    assert.equal(text(0), text(0))
    assert.notEqual(text(0), text(bars))
  })
  test(`${place}: no long tune note rubs against its chord`, () => {
    for (const s of Object.values(piece.sections)) s.tune?.split('|').forEach((bar, i) => {
      const steps = bar.trim().split(/\s+/), { tones } = chord(s.chords.trim().split(/\s+/)[i], piece.key)
      const first = steps[0]
      if (first === '.') return
      const pitch = (piece.key + degree(Number(first))) % 12
      assert.ok(tones.includes(pitch) || !tones.includes((pitch + 11) % 12), `bar ${i + 1}: ${bar}`)
    })
  })
  test(`${place}: notes fit their bar, have a sample, and stay sparse`, () => {
    const samples = new Set(samplesFor(piece))
    let calm = 0
    for (let i = 0; i < bars * 3; i++) for (const n of barNotes(piece, i)) {
      assert.ok(n.at >= 0 && n.at < long + 0.02)
      assert.ok(n.midi >= 38 && n.midi <= 96 && Number.isInteger(n.midi), `midi ${n.midi}`)
      assert.ok(samples.has(sampleId(n)), sampleId(n))
      if (!n.late) calm++
    }
    assert.ok(calm / (bars * 3 * long) < 7, 'at most seven notes per second')
  })
  test(`${place}: match point adds notes and changes none`, () => {
    const all = barNotes(piece, 9)
    assert.ok(all.some((n) => n.late) && all.some((n) => !n.late))
  })
}
test('a place without its own piece plays the one of the menu', () => assert.equal(pieceOf('nowhere' as never), pieceOf('menu')))
test('an unknown chord is an error, not a wrong note', () => { assert.throws(() => chord('4maj', 60)); assert.throws(() => chord('8', 60)) })

test('after a stall the music goes on at the right place of the grid', () => {
  assert.deepEqual(catchUp(3, 10, 11.9, 2), { index: 3, time: 10 })
  assert.deepEqual(catchUp(3, 10, 14.5, 2), { index: 5, time: 14 })
  assert.deepEqual(catchUp(3, 10, 2, 2), { index: 3, time: 10 })
})
test('the output sleeps when nobody can hear it', () => {
  const on = { music: true, effects: true, voice: true }
  assert.equal(shouldRun({ unlocked: true, hidden: false, on }), true)
  assert.equal(shouldRun({ unlocked: false, hidden: false, on }), false)
  assert.equal(shouldRun({ unlocked: true, hidden: true, on }), false)
  assert.equal(shouldRun({ unlocked: true, hidden: false, on: { ...on, music: false } }), true)
  assert.equal(shouldRun({ unlocked: true, hidden: false, on: { music: false, effects: false, voice: true } }), false)
})
test('music steps back for a voice, a sting and a pause, and the deepest counts', () => {
  const none = { speaking: false, sting: false, paused: false }
  assert.equal(musicLevel(none), 1)
  assert.ok(musicLevel({ ...none, speaking: true }) < 0.5)
  assert.equal(musicLevel({ speaking: true, sting: true, paused: true }), musicLevel({ ...none, sting: true }))
})
test('the count of sounds is limited, and the important ones stay', () => {
  const p = (name: string, rank: number, start: number) => ({ name, rank, start, end: start + 1 })
  assert.deepEqual(makeRoom([], { name: 'land', rank: 3, copies: 4 }, 0), [])
  assert.equal(makeRoom([p('land', 3, 0)], { name: 'land', rank: 3, copies: 4 }, 0.01), null)
  const oldest = p('press', 2, 0)
  assert.deepEqual(makeRoom([p('press', 2, 0.2), oldest], { name: 'press', rank: 2, copies: 2 }, 0.5), [oldest])
  const full = Array.from({ length: MOST }, (_, i) => p(`s${i}`, i === 4 ? 1 : 3, 0))
  assert.deepEqual(makeRoom(full, { name: 'land', rank: 3, copies: 4 }, 0.5), [full[4]])
  assert.equal(makeRoom(full.map((f) => ({ ...f, rank: 3 })), { name: 'roll', rank: 1, copies: 2 }, 0.5), null)
  assert.deepEqual(makeRoom(full, { name: 'land', rank: 3, copies: 4 }, 2), [])
})
test('the same take never plays twice in a row', () => {
  for (let last = 0; last < 5; last++) for (let c = 0; c < 1; c += 0.05) { const t = nextTake(5, last, c); assert.ok(t !== last && t >= 0 && t < 5) }
  assert.equal(nextTake(1, 0, 0.9), 0)
})
test('heavier is lower and louder, and a wrong weight does no harm', () => {
  assert.deepEqual(heavy(), { pitch: 1, gain: 1 })
  assert.ok(heavy(2).pitch < 1 && heavy(2).gain > 1 && heavy(0.5).pitch > 1)
  for (const w of [0, -1, 1e9, NaN]) assert.ok(heavy(w).gain > 0.5 && heavy(w).gain < 1.6)
})
test('only English voices on the device speak', () => {
  const v = (name: string, lang: string, localService = true): VoiceLike => ({ name, lang, localService, default: false })
  assert.equal(chooseVoice([]), null)
  assert.equal(chooseVoice([v('Google US English', 'en-US', false), v('Anna', 'de-DE'), v('Zarvox', 'en-US')]), null)
  assert.equal(chooseVoice([v('Daniel', 'en-GB'), v('Samantha', 'en-US'), v('Bells', 'en-US')])?.name, 'Samantha')
  assert.equal(chooseVoice([v('English United States', 'en_US')])?.name, 'English United States')
})
