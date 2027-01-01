import type { Cell, Explain, Piece, Result, Seat, Step } from '../../contract.ts'
import * as e from './engine.ts'

export type Kind = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king'
export type Officer = 'queen' | 'rook' | 'bishop' | 'knight'
export type State = {
  /** 64 letters, cell 0 first: capitals are white (seat 0), small letters black, a dot is empty. */
  board: string
  /** The id of the piece on each cell, -1 for none. */
  ids: number[]
  turn: 0 | 1
  /** Who may still castle: 1 white short, 2 white long, 4 black short, 8 black long. */
  castle: number
  /** The cell behind a pawn that just went two squares, only while an enemy pawn may really take it. */
  ep: Cell
  /** Moves of either side since the last capture or pawn move. 100 is a draw. */
  half: number
  /** The names of the positions since then, this one last. */
  seen: number[]
  /** Practice. 'cross': the first pawn on the last row wins. 'free': no draws. In both, a side that cannot move gives the turn back. */
  goal?: 'cross' | 'free'
}
/** Several moves share one path when a pawn reaches the last row. They differ in `promote`, and the queen comes first. */
export type Move = { from: Cell; to: Cell; promote?: Officer }

const KINDS: Record<string, Kind> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const OFFICERS: (Officer | undefined)[] = [undefined, undefined, 'knight', 'bishop', 'rook', 'queen']
const seatOf = (letter: string): Seat => letter === letter.toUpperCase() ? 0 : 1
export const kindAt = (s: State, cell: Cell): Kind | undefined => KINDS[s.board[cell].toLowerCase()]

export function open(s: State, turn: number = s.turn) { e.load(s.board, turn, s.castle, turn === s.turn ? s.ep : -1, s.half, s.seen, s.goal) }
const plain = (m: number): Move => {
  const promote = OFFICERS[e.promoOf(m)]
  return { from: e.toCell(e.fromOf(m)), to: e.toCell(e.toOf(m)), ...(promote && { promote }) }
}
export const same = (a: Move, b: Move) => a.from === b.from && a.to === b.to && a.promote === b.promote
/** The number of a move on the open board. A promotion without a choice takes the queen. */
function find(m: Move): number {
  const all = e.legal()
  const found = all.find(x => same(plain(x), m)) ?? all.find(x => same({ ...plain(x), promote: undefined }, m))
  if (found === undefined) throw new Error(`Illegal chess move ${m.from} to ${m.to}`)
  return found
}

/** A position from the common notation, such as '4k3/8/8/8/8/8/4P3/4K3'. Ids count the pieces from cell 0. */
export function place(rows: string, more: Partial<Pick<State, 'turn' | 'castle' | 'ep' | 'half' | 'goal'>> = {}): State {
  const board = rows.replace(/\//g, '').replace(/\d/g, d => '.'.repeat(+d))
  let id = 0
  const s: State = { board, ids: [...board].map(c => c === '.' ? -1 : id++), turn: 0, castle: 0, ep: -1, half: 0, seen: [], ...more }
  open(s)
  s.seen = [e.name()]
  return s
}
export const start = (): State => place('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', { castle: 15 })

export function moves(s: State): Move[] { open(s); return e.legal().map(plain) }
export const path = (_: State, m: Move): Cell[] => [m.from, m.to]

/** The cell of the piece that a move takes, or -1. */
function takes(s: State, m: Move): Cell {
  if (s.board[m.to] !== '.') return m.to
  return kindAt(s, m.from) === 'pawn' && (m.from - m.to) % 8 ? (m.from & ~7) + (m.to & 7) : -1
}
const castles = (s: State, m: Move) => kindAt(s, m.from) === 'king' && Math.abs(m.from - m.to) === 2
  ? m.to > m.from ? { from: m.from + 3, to: m.from + 1 } : { from: m.from - 4, to: m.from - 1 } : null

export function apply(s: State, m: Move): State {
  open(s)
  e.make(find(m))
  const ids = s.ids.slice()
  const taken = takes(s, m), rook = castles(s, m)
  if (taken >= 0) ids[taken] = -1
  ids[m.to] = ids[m.from]; ids[m.from] = -1
  if (rook) { ids[rook.to] = ids[rook.from]; ids[rook.from] = -1 }
  if (e.ep >= 0 && !e.legal().some(x => e.flagOf(x) & e.EP)) e.clearEp()
  if (s.goal && !e.canMove() && (s.goal === 'free' || (e.side ? /[a-z]/ : /[A-Z]/).test(e.text()))) e.passTurn()
  return {
    board: e.text(), ids, turn: e.side ? 1 : 0, castle: e.castle, ep: e.ep < 0 ? -1 : e.toCell(e.ep), half: e.half,
    seen: e.half ? [...s.seen, e.name()] : [e.name()], ...(s.goal && { goal: s.goal }),
  }
}

export function result(s: State): Result | null {
  const other: Seat = s.turn ? 0 : 1
  if (s.goal === 'cross') {
    const white = s.board.slice(0, 8).search(/[A-Z]/), black = s.board.slice(56).search(/[a-z]/)
    if (white >= 0) return { winners: [0], why: 'crossed', cells: [white] }
    if (black >= 0) return { winners: [1], why: 'crossed', cells: [56 + black] }
  }
  open(s)
  if (!e.canMove()) {
    const king = e.king(e.side)
    if (e.inCheck()) return { winners: [other], why: 'mate', cells: [king, ...e.attackers(king, e.side ^ 8)].map(e.toCell) }
    if (!(s.turn ? /[a-z]/ : /[A-Z]/).test(s.board)) return { winners: [other], why: 'noPieces' }
    return { winners: [], why: 'stalemate', ...(king >= 0 && { cells: [e.toCell(king)] }) }
  }
  if (s.goal === 'free') return null
  if (e.tooLittle()) return { winners: [], why: 'material' }
  if (s.half >= 100) return { winners: [], why: 'fiftyMoves' }
  const now = s.seen[s.seen.length - 1]
  if (s.seen.length > 8 && s.seen.filter(x => x === now).length > 2) return { winners: [], why: 'repetition' }
  return null
}

export function pieces(s: State): Piece[] {
  const out: Piece[] = []
  for (let cell = 0; cell < 64; cell++) {
    const kind = kindAt(s, cell)
    if (kind) out.push({ id: s.ids[cell], kind, seat: seatOf(s.board[cell]), cell })
  }
  return out
}

export function steps(s: State, m: Move): Step[] {
  const kind = kindAt(s, m.from), id = s.ids[m.from], taken = takes(s, m), rook = castles(s, m)
  const out: Step[] = [{ beat: 0, do: 'move', id, to: m.to, how: kind === 'knight' ? 'jump' : kind === 'pawn' || kind === 'king' ? 'step' : 'slide' }]
  if (taken >= 0) out.push({ beat: 0, do: 'capture', id: s.ids[taken], by: id })
  if (rook) out.push({ beat: 0, do: 'move', id: s.ids[rook.from], to: rook.to, how: 'jump' })
  if (kind === 'pawn' && (m.to < 8 || m.to > 55)) out.push({ beat: 1, do: 'become', id, kind: m.promote ?? 'queen' })
  if (s.goal === 'cross') {
    const next = apply(s, m)
    if (next.turn === s.turn && !result(next)) out.push({ beat: 1, do: 'pass', seat: s.turn ? 0 : 1 })
  }
  return out
}

/** A smooth curve: a pawn is about 65, a queen about 540, and nothing passes 1000. */
export function value(s: State, seat: Seat): number {
  open(s)
  const score = e.judge()
  return Math.round(1000 * Math.tanh((seat === s.turn ? score : -score) / 1500))
}

/* ---------- The question mark ---------- */

type Now = NonNullable<Explain['now']>

/** The way out of check that each move takes. Cells: the king's new squares, the squares between, the attacker. */
function waysOut(all: number[], attackers: number[]): Now {
  const go: Cell[] = [], block: Cell[] = [], take: Cell[] = []
  const add = (to: Cell[], sq: number) => { const c = e.toCell(sq); if (!to.includes(c)) to.push(c) }
  for (const m of all) {
    const to = e.toOf(m), hit = e.flagOf(m) & e.EP ? to + (e.side ? -16 : 16) : to
    if (attackers.includes(hit)) add(take, hit)
    else if ((e.board[e.fromOf(m)] & 7) === e.K) add(go, to)
    else add(block, to)
  }
  return [
    ...(go.length ? [{ rule: 'checkMove', cells: go }] : []),
    ...(block.length ? [{ rule: 'checkBlock', cells: block }] : []),
    ...(take.length ? [{ rule: 'checkCapture', cells: take }] : []),
  ]
}

const STRAIGHT = [[-1, 0], [0, 1], [1, 0], [0, -1]], SLANTED = [[-1, -1], [-1, 1], [1, 1], [1, -1]]
/** How a piece goes on an empty board. */
function pattern(kind: Kind, cell: Cell, seat: Seat): Cell[][] {
  const row = cell >> 3, col = cell & 7
  const inside = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8
  if (kind === 'knight') return [[-2, -1], [-2, 1], [-1, 2], [1, 2], [2, 1], [2, -1], [1, -2], [-1, -2]]
    .filter(([r, c]) => inside(row + r, col + c)).map(([r, c]) => bend(cell, cell + r * 8 + c))
  const on = seat ? 1 : -1, home = seat ? 1 : 6
  const ways = kind === 'pawn' ? [[on, 0]] : [...(kind === 'bishop' ? [] : STRAIGHT), ...(kind === 'rook' ? [] : SLANTED)]
  const most = kind === 'king' ? 1 : kind === 'pawn' ? (row === home ? 2 : 1) : 7
  return ways.flatMap(([r, c]) => { let n = 0; while (n < most && inside(row + r * (n + 1), col + c * (n + 1))) n++; return n ? [[cell, cell + (r * 8 + c) * n]] : [] })
}
/** The way of a knight, as the rule says it: two squares, then one to the side. */
function bend(from: Cell, to: Cell): Cell[] {
  const rows = (to >> 3) - (from >> 3), cols = (to & 7) - (from & 7)
  return [from, Math.abs(rows) === 2 ? from + rows * 8 : from + cols, to]
}

export function explain(s: State, cell: Cell | null): Explain {
  const kind = cell === null ? undefined : kindAt(s, cell)
  const turn = kind ? seatOf(s.board[cell!]) : s.turn
  open(s, turn)
  const from = kind ? e.toSq(cell!) : -1
  const all = e.legal().filter(m => from < 0 || e.fromOf(m) === from)
  const now: Now = []
  const king = e.king(e.side), foe = e.side ^ 8
  const attackers = king < 0 ? [] : e.attackers(king, foe)
  if (attackers.length) now.push({ rule: 'check', cells: [...attackers, king].map(e.toCell) }, ...waysOut(all, attackers))
  if (from >= 0 && king >= 0 && from !== king) {
    // Lift the piece: who sees the king now?
    const stood = e.board[from]
    e.board[from] = 0
    const pin = e.attackers(king, foe).filter(a => !attackers.includes(a))
    e.board[from] = stood
    if (pin.length && e.pseudo().filter(m => e.fromOf(m) === from).length > all.length) now.push({ rule: 'pinned', cells: [cell!, ...pin.map(e.toCell), e.toCell(king)] })
  }
  for (const m of all) {
    const p = plain(m), rook = castles(s, p)
    if (rook) now.push({ rule: 'castle', cells: [p.from, p.to, rook.from, rook.to] })
    if (e.flagOf(m) & e.EP) now.push({ rule: 'enPassant', cells: [p.from, p.to, takes(s, p)] })
    if (p.promote === 'queen') now.push({ rule: 'promote', cells: [p.from, p.to] })
  }
  // The castle of a rook is a move of the king, so the rook only names the rule.
  if (kind === 'rook') for (const m of e.legal()) {
    const p = plain(m), rook = castles(s, p)
    if (rook?.from === cell) now.push({ rule: 'castle', cells: [p.from, p.to, rook.from, rook.to] })
  }
  const shown = kind ? all.map(plain).filter(m => !m.promote || m.promote === 'queen') : []
  return {
    name: kind ?? 'chess',
    rule: kind ? `${kind}Rule` : s.goal === 'cross' ? 'goalCross' : 'goal',
    moves: [
      ...shown.map(m => { const taken = takes(s, m); return { path: kind === 'knight' ? bend(m.from, m.to) : [m.from, m.to], ...(taken >= 0 && { capture: [taken] }) } }),
      // A piece that cannot move now still shows how it goes.
      ...(kind && !shown.length ? pattern(kind, cell!, turn).map(path => ({ path, faint: true })) : []),
    ],
    ...(now.length && { now }),
  }
}

/**
 * Own pieces that the other side could win after this move, less what the move itself takes, and the king when it could be mated at once.
 * Like `danger` in ../search.ts, but it follows the exchange on one square only. The shared one tries all captures on the board, which takes seconds in a wild position.
 */
export function danger(s: State, m: Move): Cell[] {
  open(s)
  const n = find(m), to = e.toOf(n), fell = e.flagOf(n) & e.EP ? e.P : e.board[to] & 7
  const gained = fell ? e.WORTH[fell] : 0
  const risky: Cell[] = []
  e.make(n)
  for (const reply of e.legal()) {
    const at = e.flagOf(reply) & e.EP ? e.toOf(reply) + (e.side ? -16 : 16) : e.toOf(reply)
    const hit = e.flagOf(reply) & e.CAPTURE && e.exchange(reply) > gained
    e.make(reply)
    const mate = e.inCheck() && !e.canMove()
    const king = e.king(e.side)
    e.unmake(reply)
    const cell = e.toCell(hit ? at : king)
    if ((hit || mate) && !risky.includes(cell)) risky.push(cell)
  }
  return risky
}
