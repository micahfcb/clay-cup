import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLUBS } from '../src/clubs.ts'
import { apart, dress } from '../src/ui/kits.ts'
import { clean } from '../src/ui/memory.ts'
import { line, said } from '../src/ui/words.ts'

test('any two clubs can be told apart', () => {
  let least = { d: 9, who: '' }
  for (const a of CLUBS) for (const b of CLUBS) {
    const [x, y] = dress([a.id, b.id])
    const d = apart(a[x.away ? 'away' : 'home'], b[y.away ? 'away' : 'home'])
    if (d < least.d) least = { d, who: `${a.id} ${b.id}` }
  }
  assert.ok(least.d > 0.12, `${least.who}: ${least.d}`)
})
test('the first side always wears its home kit', () => { for (const a of CLUBS) for (const b of CLUBS) assert.equal(dress([a.id, b.id])[0].away, false) })
test('a damaged memory becomes a usable one', () => {
  const m = clean({ settings: { music: 'x', voice: false }, last: { checkers: { mode: 'computer', level: 9, clubs: ['nobody', 'inter'] } }, saved: 3, learned: null })
  assert.equal(m.settings.music, true); assert.equal(m.settings.voice, false)
  assert.deepEqual(m.last.checkers, { mode: 'computer', level: 1, clubs: ['barcelona', 'inter'] })
  assert.deepEqual(m.saved, {}); assert.deepEqual(m.learned, {})
})
test('every line has at most four words', () => {
  for (const k of ['man', 'king', 'board', 'goal', 'manMoves', 'kingMoves', 'mustJump', 'stepSay', 'jumpSay', 'chainSay', 'mustJumpSay', 'crownSay', 'matchSay', 'noPieces', 'noMoves', 'repetition', 'quiet', 'wins', 'twoJumps', 'takes', 'crown', 'blocks', 'safe', 'good', 'show']) {
    const text = line('checkers', k)
    assert.notEqual(text, k, `no line for ${k}`); assert.ok(said('checkers', k).length > 3)
    assert.ok(text.split(' ').length <= 4, text)
  }
})
