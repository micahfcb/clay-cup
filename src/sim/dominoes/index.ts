/**
 * Dominoes, the draw game with a double six set, for two to four. The heaviest double opens, or the heaviest tile when nobody holds a double.
 * Who cannot play draws one tile after the other until one fits, and passes when the pile is empty.
 *
 * Cells: 100 to 156 the line, 128 is the first tile, smaller numbers go to its left. 200 + seat * 30 + place: the hands.
 * 400: the pile, where `stack` counts from the bottom.
 * Kinds: 'd25' is a tile with 2 and 5. In a hand the smaller number comes first. On the line the first number is the left half. 'back' is a tile that the viewer may not see.
 * Tiles have no seat, because the same tile can lie on the pile, in a hand and in the line. The cell tells whose hand it is in.
 * An id is the place of the tile in the shuffled set, so it tells nothing about its dots.
 * When somebody draws, `steps` only moves the tile. Its face shows with the next `pieces(s, viewer)`, because steps are the same for every viewer.
 * After the last move all hands are open.
 */
import type { Cell, Explain, Game, Lesson, Result, Seat, Step } from '../../contract.ts'
import { rng } from '../rng.ts'
import type { Hooks } from '../search.ts'
import { think } from './think.ts'

export const TILES: [number, number][] = []
for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) TILES.push([a, b])
const FIRST = 128, HAND = 200, PLACES = 30, PILE = 400

export type DominoState = {
  /** Tile number for each id. What a seat may not know is mixed by `guess`. */
  deck: number[]
  /** Ids in the places of each hand, -1 for a place that became free. */
  hands: number[][]
  /** Ids, the last one is on top. */
  pile: number[]
  /** From left to right, with the numbers as they lie. */
  line: { id: number; a: number; b: number }[]
  /** Cell of the leftmost tile. */
  left: Cell
  turn: Seat
  /** The tile that must open, or -1. */
  opens: number
  /** What everybody could see: numbers that a hand cannot hold, and the ends at which the seat to move has drawn just now. */
  lacks: number[][]
  drew: number[] | null
}
/** `end` 0 is left, 1 is right. */
export type DominoMove = { do: 'play'; id: number; end: 0 | 1 } | { do: 'draw' } | { do: 'pass' }

export const tileOf = (s: DominoState, id: number): [number, number] => TILES[s.deck[id]]
export const dots = (t: [number, number]): number => t[0] + t[1]
export const held = (s: DominoState, seat: number): number[] => s.hands[seat].filter((id) => id >= 0)
const score = (s: DominoState, seat: number): number => held(s, seat).reduce((n, id) => n + dots(tileOf(s, id)), 0)
export const ends = (s: DominoState): [number, number] => [s.line[0].a, s.line[s.line.length - 1].b]
const fits = (s: DominoState, seat: number): boolean => {
  const [l, r] = ends(s)
  return held(s, seat).some((id) => { const t = tileOf(s, id); return t[0] === l || t[1] === l || t[0] === r || t[1] === r })
}

function start(seed: number, seats: number): DominoState {
  const random = rng(seed), deck = TILES.map((_, i) => i)
  for (let i = 27; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]] }
  const size = seats === 2 ? 7 : 5
  const hands = Array.from({ length: seats }, (_, seat) => Array.from({ length: size }, (_, i) => seat * size + i))
  const weight = (id: number) => { const t = TILES[deck[id]]; return (t[0] === t[1] ? 100 : 0) + dots(t) * 2 + t[1] / 10 }
  const opens = hands.flat().reduce((a, b) => (weight(b) > weight(a) ? b : a))
  return {
    deck, hands, pile: Array.from({ length: 28 - seats * size }, (_, i) => 27 - i), line: [], left: FIRST,
    turn: Math.floor(opens / size) as Seat, opens, lacks: hands.map(() => []), drew: null,
  }
}

function moves(s: DominoState): DominoMove[] {
  if (result(s)) return []
  if (!s.line.length && s.opens >= 0) return [{ do: 'play', id: s.opens, end: 1 }]
  const out: DominoMove[] = []
  for (const id of held(s, s.turn)) {
    if (!s.line.length) { out.push({ do: 'play', id, end: 1 }); continue }
    const t = tileOf(s, id), [l, r] = ends(s)
    if (t.includes(l)) out.push({ do: 'play', id, end: 0 })
    if (t.includes(r)) out.push({ do: 'play', id, end: 1 })
  }
  return out.length ? out : [s.pile.length ? { do: 'draw' } : { do: 'pass' }]
}

/** How a tile lies when it is put to an end. */
function laid(s: DominoState, id: number, end: 0 | 1): { id: number; a: number; b: number } {
  const [x, y] = tileOf(s, id)
  if (!s.line.length) return { id, a: x, b: y }
  const [l, r] = ends(s)
  return end === 0 ? (y === l ? { id, a: x, b: y } : { id, a: y, b: x }) : x === r ? { id, a: x, b: y } : { id, a: y, b: x }
}
const target = (s: DominoState, end: 0 | 1): Cell => (!s.line.length ? FIRST : end === 0 ? s.left - 1 : s.left + s.line.length)
const freePlace = (hand: number[]): number => { const i = hand.indexOf(-1); return i < 0 ? hand.length : i }

function apply(s: DominoState, m: DominoMove): DominoState {
  const turn = ((s.turn + 1) % s.hands.length) as Seat
  const change = <T>(list: T[], item: T): T[] => list.map((x, i) => (i === s.turn ? item : x))
  if (m.do === 'pass') return { ...s, turn, lacks: change(s.lacks, [...new Set([...s.lacks[s.turn], ...ends(s)])].sort()), drew: null }
  const hand = s.hands[s.turn].slice()
  if (m.do === 'draw') {
    hand[freePlace(hand)] = s.pile[s.pile.length - 1]
    return { ...s, hands: change(s.hands, hand), pile: s.pile.slice(0, -1), lacks: change(s.lacks, []), drew: ends(s) }
  }
  hand[hand.indexOf(m.id)] = -1
  const tile = laid(s, m.id, m.end), first = !s.line.length
  return {
    ...s, hands: change(s.hands, hand), turn, opens: -1, drew: null,
    line: m.end === 0 ? [tile, ...s.line] : [...s.line, tile],
    left: first ? FIRST : m.end === 0 ? s.left - 1 : s.left,
    // Only the last drawn tile fitted, and it was played. So nothing that is left fits the ends of that moment.
    lacks: s.drew ? change(s.lacks, [...new Set(s.drew)].sort()) : s.lacks,
  }
}

function result(s: DominoState): Result | null {
  if (!s.line.length) return null
  const out = s.hands.findIndex((h) => h.every((id) => id < 0))
  if (out >= 0) return { winners: [out as Seat], why: 'out' }
  if (s.pile.length || s.hands.some((_, seat) => fits(s, seat))) return null
  const all = s.hands.map((_, seat) => score(s, seat)), least = Math.min(...all)
  const winners = all.flatMap((n, seat) => (n === least ? [seat as Seat] : []))
  return winners.length === all.length ? { winners: [], why: 'sameDots' } : { winners, why: 'blocked' }
}

/** Mixes the tiles that `seat` cannot see, but keeps what the others have shown by drawing and passing. */
function guess(s: DominoState, seat: Seat, seed: number): DominoState {
  const random = rng(seed), others = s.hands.map((_, i) => i).filter((i) => i !== seat)
  const hidden = [...others.flatMap((i) => held(s, i)), ...s.pile]
  // The order of the real tiles must not matter, so it is sorted before it is mixed.
  const tiles = hidden.map((id) => s.deck[id]).sort((a, b) => a - b)
  others.sort((a, b) => s.lacks[b].length - s.lacks[a].length)
  for (let round = 0; ; round++) {
    const rest = tiles.slice(), deck = s.deck.slice(), strict = round < 40
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]] }
    const ok = others.every((i) => held(s, i).every((id) => {
      const at = rest.findIndex((t) => !strict || !TILES[t].some((n) => s.lacks[i].includes(n)))
      if (at < 0) return false
      deck[id] = rest.splice(at, 1)[0]
      return true
    }))
    if (!ok) continue
    s.pile.forEach((id, i) => { deck[id] = rest[i] })
    return { ...s, deck }
  }
}

/** Few tiles and few dots in the own hand, against the average of the others. */
function value(s: DominoState, seat: Seat): number {
  const load = s.hands.map((_, i) => held(s, i).length * 30 + score(s, i) * 4)
  const others = load.reduce((a, b) => a + b, 0) - load[seat]
  return Math.max(-950, Math.min(950, others / (load.length - 1) - load[seat]))
}

/** A position for lessons and tests, as pairs of numbers. The last tile of `pile` is on top. */
export function position(line: string, hands: string[], pile = '', turn: Seat = 0): DominoState {
  const pairs = (text: string) => text.split(' ').filter(Boolean).map((p) => [+p[0], +p[1]] as [number, number])
  const number = ([a, b]: [number, number]) => TILES.findIndex((t) => t[0] === Math.min(a, b) && t[1] === Math.max(a, b))
  const deck: number[] = []
  const add = (p: [number, number]) => deck.push(number(p)) - 1
  const s: DominoState = {
    deck, hands: hands.map((h) => pairs(h).map(add)), pile: pairs(pile).map(add), line: pairs(line).map((p) => ({ id: add(p), a: p[0], b: p[1] })),
    left: FIRST - Math.floor(pairs(line).length / 2), turn, opens: -1, lacks: hands.map(() => []), drew: null,
  }
  if (new Set(deck).size !== deck.length) throw new Error('a tile twice')
  // Tiles that are not named stay out of the game.
  for (let t = 0; t < 28; t++) if (!deck.includes(t)) deck.push(t)
  return s
}

const heaviest = (s: DominoState, m: DominoMove): boolean =>
  m.do === 'play' && moves(s).every((x) => x.do !== 'play' || dots(tileOf(s, x.id)) <= dots(tileOf(s, m.id)))
const lessons: Lesson<DominoState, DominoMove>[] = [
  { id: 'fit', title: 'fitTitle', say: 'fitSay', tasks: [
    { find: 'tileRule', start: position('33', ['35 12 46', '01 25 66'], '04 11 26'), show: { do: 'play', id: 0, end: 1 } },
    { find: 'tileRule', start: position('41 15', ['24 36 00', '55 16 02'], '13 22 06') },
    { find: 'tileRule', start: position('62 24', ['46 13 05', '33 01 12'], '55 03 11') },
  ] },
  { id: 'draw', title: 'drawTitle', say: 'drawSay', tasks: [
    { start: position('66', ['12 34', '05 16'], '46 02 36'), show: { do: 'draw' } },
    { start: position('21 15', ['34 06', '55 13'], '66 11 25') },
  ] },
  { id: 'heavy', title: 'heavyTitle', say: 'heavySay', tasks: [
    { start: position('44', ['14 46 24', '33 01 05'], '22 35 11'), show: { do: 'play', id: 1, end: 1 }, good: heaviest },
    { start: position('32 25', ['13 55 05', '46 01 12'], '22 00 16'), good: heaviest },
  ] },
  { id: 'match', title: 'matchTitle', say: 'matchSay', tasks: [], match: position('55', ['25 26 03 14', '35 13 46 02'], '11 04 66 23 01 16') },
]

const kind = (a: number, b: number) => `d${a}${b}`
const face = (s: DominoState, id: number) => { const [a, b] = tileOf(s, id); return kind(a, b) }
export const dominoes: Game<DominoState, DominoMove> & Hooks<DominoState, DominoMove> = {
  id: 'dominoes',
  seats: [2, 4],
  start,
  turn: (s) => s.turn,
  moves,
  apply,
  result,
  pieces(s, viewer) {
    const open = result(s) !== null
    return [
      ...s.line.map((t, i) => ({ id: t.id, kind: kind(t.a, t.b), seat: null, cell: s.left + i, stack: 0 })),
      ...s.hands.flatMap((hand, seat) => hand.flatMap((id, i) => {
        if (id < 0) return []
        const base = { id, seat: null, cell: HAND + seat * PLACES + i, stack: 0 }
        return [open || seat === viewer ? { ...base, kind: face(s, id) } : { ...base, kind: 'back', hidden: true }]
      })),
      ...s.pile.map((id, stack) => ({ id, kind: 'back', seat: null, cell: PILE, hidden: true, stack })),
    ]
  },
  path(s, m) {
    if (m.do === 'pass') return []
    if (m.do === 'draw') return [PILE]
    return [HAND + s.turn * PLACES + s.hands[s.turn].indexOf(m.id), target(s, m.end)]
  },
  steps(s, m) {
    if (m.do === 'pass') return [{ beat: 0, do: 'pass', seat: s.turn }]
    const next = apply(s, m), out: Step[] = []
    if (m.do === 'draw') out.push({ beat: 0, do: 'move', id: s.pile[s.pile.length - 1], to: HAND + s.turn * PLACES + freePlace(s.hands[s.turn]), how: 'slide' })
    else {
      const t = laid(s, m.id, m.end)
      out.push({ beat: 0, do: 'become', id: m.id, kind: kind(t.a, t.b) }, { beat: 0, do: 'move', id: m.id, to: target(s, m.end), how: 'step' })
    }
    // Also the last tile of the pile can end the round, when it fits nowhere.
    if (result(next)) next.hands.forEach((_, seat) => held(next, seat).forEach((id) => out.push({ beat: 1, do: 'become', id, kind: face(next, id) })))
    return out
  },
  same: (a, b) => a.do === b.do && (a.do !== 'play' || b.do !== 'play' || (a.id === b.id && a.end === b.end)),
  value,
  guess,
  explain(s, cell): Explain {
    const all = moves(s), what = all[0]?.do
    const show = all.filter((m) => m.do !== 'pass').map((m) => ({ path: dominoes.path(s, m) }))
    const now = what === 'draw' ? [{ rule: 'mustDraw', cells: [PILE] }] : what === 'pass' ? [{ rule: 'mustPass', cells: [] }]
      : !s.line.length && s.opens >= 0 ? [{ rule: 'opens', cells: show.map((x) => x.path[0]) }] : []
    if (cell === PILE) return { name: 'pile', rule: 'pileRule', moves: show.filter((x) => x.path[0] === PILE), now }
    if (cell !== null && cell >= HAND) {
      if (Math.floor((cell - HAND) / PLACES) !== s.turn) return { name: 'hiddenTile', rule: 'hiddenRule', moves: [], now }
      return { name: 'tile', rule: 'tileRule', moves: show.filter((x) => x.path[0] === cell), now }
    }
    if (cell !== null && cell >= s.left && cell < s.left + s.line.length) return { name: 'tile', rule: 'lineRule', moves: [], now }
    return { name: 'board', rule: 'goal', moves: show, now }
  },
  lessons,
  think,
  worth: () => 0,
  /** What others could play next is only a guess, so there is nothing to warn about. */
  danger: () => [],
  why(s, m) {
    if (m.do !== 'play') return m.do === 'draw' ? 'mustDraw' : 'mustPass'
    const t = tileOf(s, m.id), next = apply(s, m)
    if (!result(next) && ends(next).every((n) => next.lacks[next.turn].includes(n))) return 'blocks'
    return t[0] === t[1] ? 'double' : heaviest(s, m) ? 'heavy' : 'good'
  },
}
