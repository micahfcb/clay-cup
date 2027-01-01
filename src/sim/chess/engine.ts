/**
 * The fast inside of chess: one working board of numbers, move making, judgement and search.
 * Only this folder uses it. index.ts loads a plain state into it at the start of each call, so nothing leaks between calls.
 *
 * Squares are row * 16 + column (the "0x88" board: `sq & 0x88` is not 0 when a step leaves the board).
 * White is side 0 and moves to smaller rows. Black is side 8. A piece is its type plus its side.
 */
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6
export const EP = 1, CASTLE = 2, DOUBLE = 4, CAPTURE = 8
export const MATE = 30000
export type Goal = 'cross' | 'free' | undefined

export const toSq = (cell: number) => cell + (cell & ~7)
export const toCell = (sq: number) => (sq + (sq & 7)) >> 1
export const fromOf = (m: number) => m & 127
export const toOf = (m: number) => (m >> 7) & 127
export const promoOf = (m: number) => (m >> 14) & 7
export const flagOf = (m: number) => m >> 17

const KNIGHT = [-33, -31, -18, -14, 14, 18, 31, 33]
const ROYAL = [-17, -15, 15, 17, -16, -1, 1, 16]
const DIAGONAL = [-17, -15, 15, 17]
const STRAIGHT = [-16, -1, 1, 16]
const STEPS: number[][] = [[], [], KNIGHT, DIAGONAL, STRAIGHT, ROYAL, ROYAL]
export const WORTH = [0, 100, 320, 330, 500, 900, 20000]
const PHASE = [0, 0, 1, 1, 2, 4, 0]

/* ---------- The working board ---------- */

export const board = new Int8Array(128)
export let side = 0
export let castle = 0
export let ep = -1
export let half = 0
let goal: Goal
const kings = new Int16Array(9)
/** Pieces that are not pawns or kings, for each side. */
const officers = new Int8Array(9)
let mg = 0, eg = 0, phase = 0, lo = 0, hi = 0

const DEEP = 1024
let sp = 0
const uTaken = new Int8Array(DEEP), uCastle = new Int8Array(DEEP), uEp = new Int16Array(DEEP), uHalf = new Int16Array(DEEP)
const uMg = new Int32Array(DEEP), uEg = new Int32Array(DEEP), uPhase = new Int16Array(DEEP)
const uLo = new Int32Array(DEEP), uHi = new Int32Array(DEEP)

// Numbers that name a position (Zobrist). A fixed seed: saved matches keep their meaning.
let z = 0x2f6e2b1
const word = () => { z ^= z << 13; z ^= z >>> 17; z ^= z << 5; return z | 0 }
const zLo = new Int32Array(2048), zHi = new Int32Array(2048)
for (let i = 0; i < 2048; i++) { zLo[i] = word(); zHi[i] = word() & 0x1fffff }
const zCastle = new Int32Array(32), zEp = new Int32Array(256)
for (let i = 0; i < 32; i++) zCastle[i] = i & 16 ? word() & 0x1fffff : word()
for (let i = 0; i < 256; i++) zEp[i] = i & 128 ? word() & 0x1fffff : word()
const SIDE_LO = word(), SIDE_HI = word() & 0x1fffff

const keeps = new Uint8Array(128).fill(15)
keeps[0x74] = 12; keeps[0x77] = 14; keeps[0x70] = 13
keeps[0x04] = 3; keeps[0x07] = 11; keeps[0x00] = 7

// Worth plus place of each piece, in the middle game and in the endgame, positive for white.
const placeMg = new Int32Array(2048), placeEg = new Int32Array(2048)
for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
  const far = Math.abs(2 * c - 7) + Math.abs(2 * r - 7), up = 6 - r, home = r === 7
  const mid = c === 3 || c === 4, near = c === 2 || c === 5
  const m = [0,
    up * 4 + (mid ? [-16, 4, 24, 26, 20, 20, 0][Math.max(up, 0)] : near ? [0, 2, 10, 10, 8, 8, 0][Math.max(up, 0)] : c === 0 || c === 7 ? -5 : 0),
    24 - far * 5 - (home ? 6 : 0),
    14 - far * 2 - (home ? 12 : 0),
    (r === 1 ? 15 : 0) + (home ? (mid ? 8 : near ? 5 : 0) : 0),
    (home ? 2 : 4 - far) - (r < 5 ? 4 : 0),
    home ? [12, 24, 18, -6, 0, -12, 32, 20][c] : -18 * (7 - r) - (mid ? 10 : 0),
  ]
  const e = [0, 12 + up * 4 + up * up * 3, 16 - far * 4, 8 - far * 1.5, r === 1 ? 20 : 12, 20 - far * 3, 34 - far * 5]
  for (let t = P; t <= K; t++) {
    const worth = t === K ? 0 : WORTH[t]
    const sq = r * 16 + c, mirror = (7 - r) * 16 + c
    placeMg[t << 7 | sq] = Math.round(worth + m[t]); placeMg[(t | 8) << 7 | mirror] = -Math.round(worth + m[t])
    placeEg[t << 7 | sq] = Math.round(worth + e[t]); placeEg[(t | 8) << 7 | mirror] = -Math.round(worth + e[t])
  }
}

function put(piece: number, sq: number) {
  board[sq] = piece
  const i = piece << 7 | sq
  mg += placeMg[i]; eg += placeEg[i]; lo ^= zLo[i]; hi ^= zHi[i]
  phase += PHASE[piece & 7]
  const t = piece & 7
  if (t === K) kings[piece & 8] = sq
  else if (t !== P) officers[piece & 8]++
}
function lift(sq: number) {
  const piece = board[sq], i = piece << 7 | sq
  board[sq] = 0
  mg -= placeMg[i]; eg -= placeEg[i]; lo ^= zLo[i]; hi ^= zHi[i]
  phase -= PHASE[piece & 7]
  const t = piece & 7
  if (t !== P && t !== K) officers[piece & 8]--
}
const markEp = () => { if (ep >= 0) { lo ^= zEp[ep]; hi ^= zEp[ep | 128] } }

const LETTERS = '.PNBRQK..pnbrqk'
const CODE = new Int8Array(128)
for (let i = 1; i < LETTERS.length; i++) if (LETTERS[i] !== '.') CODE[LETTERS.charCodeAt(i)] = i

/** `seen` holds the names of the earlier positions and, last, of this one. */
export function load(text: string, turn: number, rights: number, epCell: number, clock: number, seen: readonly number[], g: Goal) {
  board.fill(0)
  kings[0] = kings[8] = -1; officers[0] = officers[8] = 0
  mg = eg = phase = lo = hi = 0
  for (let c = 0; c < 64; c++) { const p = CODE[text.charCodeAt(c)]; if (p) put(p, toSq(c)) }
  side = turn ? 8 : 0
  castle = rights; half = clock; goal = g
  ep = epCell < 0 ? -1 : toSq(epCell)
  if (side) { lo ^= SIDE_LO; hi ^= SIDE_HI }
  lo ^= zCastle[castle]; hi ^= zCastle[castle | 16]
  markEp()
  sp = 0
  for (let i = Math.max(0, seen.length - 1 - 120); i < seen.length - 1; i++) { uLo[sp] = seen[i] | 0; uHi[sp] = Math.floor(seen[i] / 4294967296); sp++ }
}
/** The name of the position: 53 bits, so that it stays exact in JSON. */
export const name = () => hi * 4294967296 + (lo >>> 0)
export const text = () => { let s = ''; for (let c = 0; c < 64; c++) s += LETTERS[board[toSq(c)]]; return s }
export const king = (s: number) => kings[s]
export const clearEp = () => { markEp(); ep = -1 }
export function passTurn() { clearEp(); side ^= 8; lo ^= SIDE_LO; hi ^= SIDE_HI }

export function attacked(sq: number, by: number): boolean {
  const pawn = by ? -1 : 1
  let a = sq + 15 * pawn
  if (!(a & 0x88) && board[a] === (P | by)) return true
  a = sq + 17 * pawn
  if (!(a & 0x88) && board[a] === (P | by)) return true
  for (let i = 0; i < 8; i++) { a = sq + KNIGHT[i]; if (!(a & 0x88) && board[a] === (N | by)) return true }
  const slide = by
  for (let i = 0; i < 8; i++) {
    const d = ROYAL[i], line = i < 4 ? B : R
    a = sq + d
    if (a & 0x88) continue
    let p = board[a]
    if (p === (K | by)) return true
    while (!p) { a += d; if (a & 0x88) break; p = board[a] }
    if (a & 0x88) continue
    if (p === (line | slide) || p === (Q | slide)) return true
  }
  return false
}
export const inCheck = (s = side) => kings[s] >= 0 && attacked(kings[s], s ^ 8)

/** The squares of all pieces of `by` that attack `sq`, the cheapest first. */
export function attackers(sq: number, by: number): number[] {
  const found: number[] = []
  const pawn = by ? -1 : 1
  for (const d of [15 * pawn, 17 * pawn]) { const a = sq + d; if (!(a & 0x88) && board[a] === (P | by)) found.push(a) }
  for (const d of KNIGHT) { const a = sq + d; if (!(a & 0x88) && board[a] === (N | by)) found.push(a) }
  ROYAL.forEach((d, i) => {
    let a = sq + d
    if (!(a & 0x88) && board[a] === (K | by)) found.push(a)
    while (!(a & 0x88) && !board[a]) a += d
    if (!(a & 0x88) && (board[a] === (Q | by) || board[a] === ((i < 4 ? B : R) | by))) found.push(a)
  })
  return found.sort((a, b) => (board[a] & 7) - (board[b] & 7))
}

/* ---------- Moves ---------- */

const ROOM = 256, PLIES = 100
const list = new Int32Array(ROOM * (PLIES + 2)), rank = new Int32Array(ROOM * (PLIES + 2))

/** Writes the moves into `list` from `at`, and returns the end. They may still leave the own king in check. */
function generate(at: number, noisy: boolean): number {
  const us = side, them = us ^ 8
  let n = at
  for (let from = 0; from < 120; from++) {
    if (from & 0x88) { from += 7; continue }
    const p = board[from]
    if (!p || (p & 8) !== us) continue
    const t = p & 7
    if (t === P) {
      const d = us ? 16 : -16, last = us ? 7 : 0, first = us ? 1 : 6
      const one = from + d
      if (one & 0x88) continue
      const crowns = one >> 4 === last
      if (!board[one]) {
        if (crowns) n = crown(n, from, one, 0, noisy)
        else if (!noisy) {
          list[n++] = from | one << 7
          if (from >> 4 === first && !board[one + d]) list[n++] = from | (one + d) << 7 | DOUBLE << 17
        }
      }
      for (let s = -1; s < 2; s += 2) {
        const to = one + s
        if (to & 0x88) continue
        const q = board[to]
        if (q) { if ((q & 8) === them && (q & 7) !== K) { if (crowns) n = crown(n, from, to, CAPTURE, noisy); else list[n++] = from | to << 7 | CAPTURE << 17 } }
        else if (to === ep) list[n++] = from | to << 7 | (EP | CAPTURE) << 17
      }
      continue
    }
    const steps = STEPS[t], slides = t > N && t < K
    for (let i = 0; i < steps.length; i++) {
      const d = steps[i]
      for (let to = from + d; !(to & 0x88); to += d) {
        const q = board[to]
        if (q) { if ((q & 8) === them && (q & 7) !== K) list[n++] = from | to << 7 | CAPTURE << 17; break }
        if (!noisy) list[n++] = from | to << 7
        if (!slides) break
      }
    }
    if (t === K && !noisy && castle) {
      const home = us ? 0x04 : 0x74, rook = R | us
      if (from !== home) continue
      const short = castle & (us ? 4 : 1) && board[home + 3] === rook && !board[home + 1] && !board[home + 2]
      const long = castle & (us ? 8 : 2) && board[home - 4] === rook && !board[home - 1] && !board[home - 2] && !board[home - 3]
      if ((short || long) && !attacked(home, them)) {
        if (short && !attacked(home + 1, them)) list[n++] = home | (home + 2) << 7 | CASTLE << 17
        if (long && !attacked(home - 1, them)) list[n++] = home | (home - 2) << 7 | CASTLE << 17
      }
    }
  }
  return n
}
function crown(n: number, from: number, to: number, flag: number, noisy: boolean): number {
  const m = from | to << 7 | flag << 17
  list[n++] = m | Q << 14
  if (!noisy && goal !== 'cross') { list[n++] = m | R << 14; list[n++] = m | B << 14; list[n++] = m | N << 14 }
  return n
}

export function make(m: number) {
  const from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = m >> 17, us = side, p = board[from]
  uCastle[sp] = castle; uEp[sp] = ep; uHalf[sp] = half; uMg[sp] = mg; uEg[sp] = eg; uPhase[sp] = phase; uLo[sp] = lo; uHi[sp] = hi
  const at = flag & EP ? to + (us ? -16 : 16) : to
  const taken = board[at]
  uTaken[sp++] = taken
  markEp(); ep = -1
  if (taken) lift(at)
  lift(from)
  put(promo ? promo | us : p, to)
  if (flag & CASTLE) { const short = to > from; lift(short ? from + 3 : from - 4); put(R | us, short ? from + 1 : from - 1) }
  const rights = castle & keeps[from] & keeps[to]
  if (rights !== castle) { lo ^= zCastle[castle] ^ zCastle[rights]; hi ^= zCastle[castle | 16] ^ zCastle[rights | 16]; castle = rights }
  if (flag & DOUBLE) {
    const foe = P | us ^ 8
    if ((!((to + 1) & 0x88) && board[to + 1] === foe) || (!((to - 1) & 0x88) && board[to - 1] === foe)) { ep = (from + to) >> 1; markEp() }
  }
  half = taken || (p & 7) === P ? 0 : half + 1
  side ^= 8; lo ^= SIDE_LO; hi ^= SIDE_HI
}
export function unmake(m: number) {
  const from = m & 127, to = (m >> 7) & 127, flag = m >> 17
  side ^= 8
  const us = side, now = board[to], t = (m >> 14) & 7 ? P : now & 7
  sp--
  board[to] = 0; board[from] = t | us
  if (t === K) kings[us] = from
  else if (t === P && (now & 7) !== P) officers[us]--
  const taken = uTaken[sp]
  if (taken) { board[flag & EP ? to + (us ? -16 : 16) : to] = taken; if ((taken & 7) !== P) officers[us ^ 8]++ }
  if (flag & CASTLE) { const short = to > from; board[short ? from + 1 : from - 1] = 0; board[short ? from + 3 : from - 4] = R | us }
  castle = uCastle[sp]; ep = uEp[sp]; half = uHalf[sp]; mg = uMg[sp]; eg = uEg[sp]; phase = uPhase[sp]; lo = uLo[sp]; hi = uHi[sp]
}

/** All legal moves of the side to move. */
export function legal(ply = PLIES): number[] {
  const at = ply * ROOM, end = generate(at, false), us = side, out: number[] = []
  for (let i = at; i < end; i++) { const m = list[i]; make(m); if (!inCheck(us)) out.push(m); unmake(m) }
  return out
}
/** Also the moves that the own king forbids. */
export function pseudo(): number[] { const at = PLIES * ROOM; return Array.from(list.subarray(at, generate(at, false))) }
export function canMove(): boolean {
  const at = PLIES * ROOM, end = generate(at, false), us = side
  for (let i = at; i < end; i++) { const m = list[i]; make(m); const ok = !inCheck(us); unmake(m); if (ok) return true }
  return false
}
export function perft(depth: number): number {
  const at = depth * ROOM, end = generate(at, false), us = side
  let n = 0
  for (let i = at; i < end; i++) { const m = list[i]; make(m); if (!inCheck(us)) n += depth > 1 ? perft(depth - 1) : 1; unmake(m) }
  return n
}

/** True when neither side can ever mate: king against king, one light officer, or bishops that all stand on one colour. */
export function tooLittle(): boolean {
  if (kings[0] < 0 || kings[8] < 0 || officers[0] + officers[8] > 4 || phase > officers[0] + officers[8]) return false
  let knights = 0, shades = 0, light = 0
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) { sq += 7; continue }
    const t = board[sq] & 7
    if (!t || t === K) continue
    if (t === P || t > B) return false
    light++
    if (t === N) knights++
    else shades |= 1 << (((sq >> 4) + sq) & 1)
  }
  return light < 2 || (!knights && shades < 3)
}

/* ---------- Judgement ---------- */

/** Gain of the exchange that this move begins on its target square, when both sides take with their cheapest piece and may stop. */
export function exchange(m: number): number {
  const from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = m >> 17
  const at = flag & EP ? to + (side ? -16 : 16) : to
  const moved = board[from], taken = board[at], stood = board[to]
  const gain = (taken ? WORTH[taken & 7] : 0) + (promo ? WORTH[promo] - WORTH[P] : 0)
  board[at] = 0; board[from] = 0; board[to] = promo ? promo | side : moved
  const reply = retake(to, side ^ 8)
  board[to] = stood; board[at] = taken; board[from] = moved
  return gain - reply
}
function retake(sq: number, by: number): number {
  const from = cheapest(sq, by)
  if (from < 0) return 0
  const taken = board[sq], moved = board[from]
  if ((moved & 7) === K && cheapest(sq, by ^ 8) >= 0) return 0
  board[from] = 0; board[sq] = moved
  const gain = WORTH[taken & 7] - retake(sq, by ^ 8)
  board[sq] = taken; board[from] = moved
  return gain > 0 ? gain : 0
}
function cheapest(sq: number, by: number): number {
  const pawn = by ? -1 : 1
  let a = sq + 15 * pawn
  if (!(a & 0x88) && board[a] === (P | by)) return a
  a = sq + 17 * pawn
  if (!(a & 0x88) && board[a] === (P | by)) return a
  for (let i = 0; i < 8; i++) { a = sq + KNIGHT[i]; if (!(a & 0x88) && board[a] === (N | by)) return a }
  let best = 9, where = -1
  for (let i = 0; i < 8; i++) {
    const d = ROYAL[i], line = i < 4 ? B : R
    a = sq + d
    if (!(a & 0x88) && board[a] === (K | by) && best > K) { best = K; where = a; continue }
    while (!(a & 0x88) && !board[a]) a += d
    if (a & 0x88) continue
    const p = board[a]
    if ((p & 8) !== by) continue
    const t = p & 7
    if ((t === line || t === Q) && t < best) { best = t; where = a }
  }
  return where
}

const spots = new Int16Array(64)
const firstPawn = new Int8Array(20), lastPawn = new Int8Array(20), countPawn = new Int8Array(20)
const REACH_MG = [0, 0, 4, 5, 2, 1, 0], REACH_EG = [0, 0, 4, 5, 4, 3, 0], DANGER = [0, 0, 2, 2, 3, 5, 0]
const PASSED = [0, 70, 42, 24, 12, 6, 4, 0]
let flavour = 0

/** How good the board is for the side to move, in hundredths of a pawn. */
export function judge(): number {
  let m = mg, e = eg, n = 0
  firstPawn.fill(9); lastPawn.fill(-1); countPawn.fill(0)
  let bishopsW = 0, bishopsB = 0
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) { sq += 7; continue }
    const p = board[sq]
    if (!p) continue
    spots[n++] = sq
    const t = p & 7
    if (t === P) {
      const f = (p & 8 ? 10 : 0) + (sq & 7) + 1, r = sq >> 4
      countPawn[f]++
      if (r < firstPawn[f]) firstPawn[f] = r
      if (r > lastPawn[f]) lastPawn[f] = r
    } else if (t === B) { if (p & 8) bishopsB++; else bishopsW++ }
  }
  if (bishopsW > 1) { m += 28; e += 40 }
  if (bishopsB > 1) { m -= 28; e -= 40 }
  let dangerW = 0, dangerB = 0, helpersW = 0, helpersB = 0
  for (let i = 0; i < n; i++) {
    const sq = spots[i], p = board[sq], t = p & 7, black = p & 8, sign = black ? -1 : 1
    if (t === P) {
      const c = (sq & 7) + 1, r = sq >> 4, own = black ? 10 : 0, foe = 10 - own
      if (countPawn[own + c] > 1) { m -= 8 * sign; e -= 14 * sign }
      if (!countPawn[own + c - 1] && !countPawn[own + c + 1]) { m -= 10 * sign; e -= 12 * sign }
      const free = black
        ? lastPawn[foe + c] <= r && lastPawn[foe + c - 1] <= r && lastPawn[foe + c + 1] <= r
        : firstPawn[foe + c] >= r && firstPawn[foe + c - 1] >= r && firstPawn[foe + c + 1] >= r
      if (free) { const bonus = PASSED[black ? 7 - r : r]; m += (bonus >> 1) * sign; e += bonus * sign }
      continue
    }
    if (t === K) {
      if (officers[black ^ 8] > 2) {
        const c = (sq & 7) + 1, r = sq >> 4, own = black ? 10 : 0
        let open = 0
        for (let f = Math.max(1, c - 1); f <= Math.min(8, c + 1); f++) {
          const close = black ? firstPawn[own + f] - r : r - lastPawn[own + f]
          if (!countPawn[own + f]) open += 20
          else if (close < 1 || close > 2) open += 10
        }
        m -= open * sign
      }
      continue
    }
    const target = kings[black ^ 8], steps = STEPS[t], slides = t !== N
    let reach = 0, hits = 0
    for (let j = 0; j < steps.length; j++) {
      const d = steps[j]
      for (let to = sq + d; !(to & 0x88); to += d) {
        const q = board[to]
        if (target >= 0) { const gap = to - target; if (gap === 1 || gap === -1 || (gap > 14 && gap < 18) || (gap < -14 && gap > -18)) hits++ }
        if (q) { if ((q & 8) !== black) reach++; break }
        reach++
        if (!slides) break
      }
    }
    m += REACH_MG[t] * reach * sign; e += REACH_EG[t] * reach * sign
    if (hits) { if (black) { dangerW += DANGER[t] * hits; helpersW++ } else { dangerB += DANGER[t] * hits; helpersB++ } }
    if (t === R) {
      const c = (sq & 7) + 1, own = black ? 10 : 0
      if (!countPawn[own + c]) { const open = countPawn[10 - own + c] ? 10 : 20; m += open * sign; e += 8 * sign }
    }
  }
  if (helpersW > 1) m -= Math.min(260, dangerW * dangerW >> 1)
  if (helpersB > 1) m += Math.min(260, dangerB * dangerB >> 1)
  // Drive a bare king to the edge and bring the own king near.
  if (kings[0] >= 0 && kings[8] >= 0 && phase < 14 && Math.abs(eg) > 350) {
    const weak = eg > 0 ? 8 : 0
    if (officers[weak] === 0 || officers[weak ^ 8] - officers[weak] > 1) {
      const a = kings[weak], b = kings[weak ^ 8]
      const edge = Math.abs(2 * (a & 7) - 7) + Math.abs(2 * (a >> 4) - 7)
      const gap = Math.abs((a & 7) - (b & 7)) + Math.abs((a >> 4) - (b >> 4))
      const push = edge * 8 + (14 - gap) * 6
      e += weak ? push : -push
    }
  }
  const part = Math.min(24, phase)
  const score = ((m * part + e * (24 - part)) / 24) | 0
  const taste = flavour ? ((lo ^ flavour) & 15) - 7 : 0
  return (side ? -score : score) + 8 + taste
}

/* ---------- Search ---------- */

const SIZE = 1 << 17
let tLo: Int32Array, tHi: Int32Array, tMove: Int32Array, tData: Int32Array
const killers = new Int32Array(2 * (PLIES + 2)), history = new Int32Array(2048)
export let nodes = 0
let stop = false, until: () => boolean = () => false, limit = 0

const tick = () => { if ((++nodes & 511) === 0 && (until() || nodes >= limit)) stop = true }
const repeated = () => { for (let i = sp - 2, last = sp - half; i >= last && i >= 0; i -= 2) if (uLo[i] === lo && uHi[i] === hi) return true; return false }

function order(at: number, end: number, best: number, ply: number) {
  for (let i = at; i < end; i++) {
    const m = list[i], flag = m >> 17
    if (m === best) rank[i] = 1 << 30
    else if (flag & CAPTURE || (m >> 14) & 7) {
      const taken = flag & EP ? P : board[(m >> 7) & 127] & 7
      rank[i] = (1 << 24) + WORTH[taken] * 16 - WORTH[board[m & 127] & 7] / 16 + ((m >> 14) & 7 ? WORTH[(m >> 14) & 7] * 8 : 0) | 0
    } else if (m === killers[ply * 2]) rank[i] = 1 << 22
    else if (m === killers[ply * 2 + 1]) rank[i] = (1 << 22) - 1
    else rank[i] = history[board[m & 127] << 7 | (m >> 7) & 127]
  }
}
function pick(i: number, end: number): number {
  let best = i
  for (let j = i + 1; j < end; j++) if (rank[j] > rank[best]) best = j
  const m = list[best]
  if (best !== i) { const r = rank[best]; list[best] = list[i]; rank[best] = rank[i]; list[i] = m; rank[i] = r }
  return m
}

/** Only captures, until the board is quiet. */
function quiet(alpha: number, beta: number, ply: number): number {
  tick()
  if (stop) return 0
  const us = side, check = inCheck()
  if (ply >= PLIES - 1) return judge()
  let best = -MATE + ply
  if (!check) {
    best = judge()
    if (best >= beta) return best
    if (best > alpha) alpha = best
  }
  const stand = best, at = ply * ROOM, end = generate(at, !check)
  order(at, end, 0, ply)
  let any = false
  for (let i = at; i < end; i++) {
    const m = pick(i, end)
    if (!check) {
      const taken = m >> 17 & EP ? P : board[(m >> 7) & 127] & 7
      if (!((m >> 14) & 7) && stand + WORTH[taken] + 150 < alpha) continue
      if (WORTH[board[m & 127] & 7] > WORTH[taken] && exchange(m) < 0) continue
    }
    make(m)
    if (inCheck(us)) { unmake(m); continue }
    any = true
    const score = goal === 'cross' && (m >> 14) & 7 ? MATE - ply - 1 : -quiet(-beta, -alpha, ply + 1)
    unmake(m)
    if (stop) return 0
    if (score > best) { best = score; if (score > alpha) { alpha = score; if (score >= beta) break } }
  }
  if (check && !any) return -MATE + ply
  return best
}

function search(depth: number, alpha: number, beta: number, ply: number, mayPass: boolean): number {
  tick()
  if (stop) return 0
  if (half >= 100 || repeated() || tooLittle()) return 0
  if (alpha < -MATE + ply) alpha = -MATE + ply
  if (beta > MATE - ply - 1) beta = MATE - ply - 1
  if (alpha >= beta) return alpha
  const us = side, check = inCheck()
  if (check) depth++
  if (depth <= 0 || ply >= PLIES - 2) return quiet(alpha, beta, ply)
  const slot = lo & (SIZE - 1), wide = beta - alpha > 1
  let first = 0
  if (tLo[slot] === lo && tHi[slot] === hi && tData[slot]) {
    first = tMove[slot]
    const data = tData[slot], kind = data & 3
    let score = (data >> 8) - 32000
    if (score > MATE - 200) score -= ply; else if (score < -MATE + 200) score += ply
    if (!wide && (data >> 2 & 63) >= depth && (kind === 3 || (kind === 1 && score >= beta) || (kind === 2 && score <= alpha))) return score
  }
  if (!wide && !check && beta < MATE - 200 && beta > -MATE + 200) {
    const now = judge()
    if (depth <= 3 && now - 100 * depth >= beta) return now
    if (mayPass && depth >= 3 && now >= beta && officers[us]) {
      uLo[sp] = lo; uHi[sp] = hi
      const wasEp = ep, wasHalf = half
      passTurn(); half = 0; sp++
      const score = -search(depth - 3 - (depth > 6 ? 1 : 0), -beta, -beta + 1, ply + 1, false)
      sp--; half = wasHalf; passTurn(); ep = wasEp; markEp()
      if (stop) return 0
      if (score >= beta) return score > MATE - 200 ? beta : score
    }
  }
  const at = ply * ROOM, end = generate(at, false)
  order(at, end, first, ply)
  let best = -MATE - 1, chosen = 0, n = 0
  const before = alpha
  for (let i = at; i < end; i++) {
    const m = pick(i, end), calm = !(m >> 17 & CAPTURE) && !((m >> 14) & 7)
    make(m)
    if (inCheck(us)) { unmake(m); continue }
    n++
    let score: number
    if (goal === 'cross' && (m >> 14) & 7) score = MATE - ply - 1
    else if (n === 1) score = -search(depth - 1, -beta, -alpha, ply + 1, true)
    else {
      const less = calm && !check && depth >= 3 && n > 4 ? (n > 12 && depth > 4 ? 2 : 1) : 0
      score = -search(depth - 1 - less, -alpha - 1, -alpha, ply + 1, true)
      if (score > alpha && less && !stop) score = -search(depth - 1, -alpha - 1, -alpha, ply + 1, true)
      if (score > alpha && score < beta && !stop) score = -search(depth - 1, -beta, -alpha, ply + 1, true)
    }
    unmake(m)
    if (stop) return 0
    if (score > best) {
      best = score; chosen = m
      if (score > alpha) {
        alpha = score
        if (score >= beta) {
          if (calm) {
            if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m }
            const h = board[m & 127] << 7 | (m >> 7) & 127
            history[h] = Math.min(1 << 20, history[h] + depth * depth)
          }
          break
        }
      }
    }
  }
  // Nothing to move: mate, an empty side, or stalemate.
  if (!n) return check || !hasPieces(us) ? -MATE + ply : goal ? judge() : 0
  const kind = best >= beta ? 1 : best > before ? 3 : 2
  const kept = best > MATE - 200 ? best + ply : best < -MATE + 200 ? best - ply : best
  tLo[slot] = lo; tHi[slot] = hi; tMove[slot] = chosen; tData[slot] = (kept + 32000) << 8 | Math.min(63, depth) << 2 | kind
  return best
}
function hasPieces(s: number): boolean {
  for (let sq = 0; sq < 120; sq++) { if (sq & 0x88) { sq += 7; continue } const p = board[sq]; if (p && (p & 8) === s) return true }
  return false
}

function prepare(stopWhen: () => boolean, budget: number, taste: number) {
  if (!tLo) { tLo = new Int32Array(SIZE); tHi = new Int32Array(SIZE); tMove = new Int32Array(SIZE); tData = new Int32Array(SIZE) }
  else tData.fill(0)
  killers.fill(0); history.fill(0)
  nodes = 0; stop = false; until = stopWhen; limit = budget; flavour = taste
}

export type Found = { move: number; score: number; depth: number; nodes: number }
/** Looks one ply deeper again and again, until `depth`, `until` or the node budget ends it. */
export function best(depth: number, stopWhen: () => boolean, budget: number, taste: number): Found {
  prepare(stopWhen, budget, taste)
  const roots = legal()
  let move = roots[0], score = 0, done = 0
  if (roots.length > 1) for (let d = 1; d <= depth; d++) {
    let alpha = -MATE - 1, top = -1
    for (let i = 0; i < roots.length; i++) {
      const m = roots[i]
      make(m)
      let s: number
      if (goal === 'cross' && promoOf(m)) s = MATE - 1
      else if (i === 0) s = -search(d - 1, -MATE - 1, -alpha, 1, true)
      else {
        s = -search(d - 1, -alpha - 1, -alpha, 1, true)
        if (s > alpha && !stop) s = -search(d - 1, -MATE - 1, -alpha, 1, true)
      }
      unmake(m)
      if (stop) break
      if (s > alpha) { alpha = s; top = i }
    }
    if (top >= 0) { move = roots[top]; score = alpha; roots.splice(top, 1); roots.unshift(move) }
    if (stop) break
    done = d
    if (Math.abs(score) > MATE - 200 && MATE - Math.abs(score) <= d) break
  }
  flavour = 0
  return { move, score, depth: done, nodes }
}

/** The exact score of each move, `depth` plies deep with captures to the end. Depth 0 judges the board right after the move. */
export function scores(moves: number[], depth: number, stopWhen: () => boolean): number[] {
  prepare(stopWhen, Infinity, 0)
  return moves.map(m => {
    make(m)
    let s: number
    if (goal === 'cross' && promoOf(m)) s = MATE - 1
    else if (half >= 100 || repeated() || tooLittle()) s = 0
    else if (!canMove()) s = inCheck() || !hasPieces(side) ? MATE - 1 : goal ? -judge() : 0
    else s = depth && !stop ? -search(depth, -MATE - 1, MATE + 1, 1, false) : -judge()
    unmake(m)
    return s
  })
}
