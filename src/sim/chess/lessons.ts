import type { Lesson } from '../../contract.ts'
import { apply, explain, type Move, place, result, type State } from './rules.ts'

type Task = Lesson<State, Move>['tasks'][number]
const free = (rows: string, more: Parameters<typeof place>[1] = {}) => place(rows, { goal: 'free', ...more })
const go = (from: number, to: number): Move => ({ from, to })

const takes = (s: State, m: Move) => apply(s, m).board.replace(/\./g, '').length < s.board.replace(/\./g, '').length
const mates = (s: State, m: Move) => result(apply(s, m))?.why === 'mate'
const by = (rule: string) => (s: State, m: Move) => !!explain(s, m.from).now?.some(n => n.rule === rule && n.cells.includes(m.to))
/** The coach does the first task, and the player repeats it. The next ones are new. */
const lesson = (id: string, tasks: Task[], match?: State): Lesson<State, Move> => ({ id, title: `${id}Title`, say: `${id}Say`, tasks, ...(match && { match }) })

const pawnsOnly = place('8/2ppp3/8/8/8/8/P1PPP3/8', { goal: 'cross' })
const castling = (castle: number) => free('4k3/pppppppp/8/8/8/8/PPPPPPPP/R3K2R', { castle })

/** The enemy's pawn goes two steps first. */
const rush = (rows: string, move: Move) => { const start = free(rows, { turn: 1 }); return { before: { start, move }, start: apply(start, move) } }

export const lessons: Lesson<State, Move>[] = [
  lesson('pawn', [
    { start: free('8/8/8/8/8/8/3P4/8'), show: go(51, 35) },
    { start: free('8/8/8/8/2p5/3P4/8/8'), show: go(43, 34), good: takes },
    { start: free('8/8/8/3pp3/3P4/8/8/8'), show: go(35, 28), good: takes },
  ]),
  lesson('rook', [
    { start: free('8/8/8/8/3R4/8/8/8'), show: go(35, 3) },
    { start: free('8/3p4/8/8/3R4/8/8/8'), show: go(35, 11), good: takes },
    { start: free('8/8/8/1p6/8/3P4/1R1P4/8'), show: go(49, 25), good: takes },
  ]),
  lesson('bishop', [
    { start: free('8/8/8/8/3B4/8/8/8'), show: go(35, 7) },
    { start: free('8/6p1/8/8/3B4/8/8/8'), show: go(35, 14), good: takes },
    { start: free('8/3p4/8/1p6/8/3B4/8/8'), show: go(43, 25), good: takes },
  ]),
  lesson('queen', [
    { start: free('8/8/8/8/3Q4/8/8/8'), show: go(35, 8) },
    { start: free('8/8/1p6/8/3Q4/8/8/8'), show: go(35, 17), good: takes },
    { start: free('8/8/3p4/8/3Q4/5p2/8/8'), show: go(35, 19), good: takes },
  ]),
  lesson('king', [
    { start: free('8/8/8/8/3K4/8/8/8'), show: go(35, 27) },
    { start: free('8/8/8/3p4/3K4/8/8/8'), show: go(35, 27), good: takes },
    // Two enemies stand beside the king. The rook guards one of them.
    { start: free('3r4/8/8/3p4/3K4/2p5/8/8'), show: go(35, 42), good: takes },
  ]),
  lesson('knight', [
    { start: free('8/8/8/8/3N4/8/8/8'), show: go(35, 18) },
    { start: free('8/8/4p3/2PPP3/2PNP3/2PPP3/8/8'), show: go(35, 20), good: takes },
    { start: free('8/8/2p5/8/3N4/1p3p2/8/8'), show: go(35, 18), good: takes },
  ]),
  lesson('pawnMatch', [
    { start: pawnsOnly, show: go(51, 35) },
    { start: place('8/3P4/8/8/5p2/8/5P2/8', { goal: 'cross' }), show: { ...go(11, 3), promote: 'queen' }, good: (s, m) => result(apply(s, m))?.why === 'crossed' },
  ], pawnsOnly),
  lesson('check', [
    // Move away, block, capture. In each position only that one way out exists.
    { find: 'check', start: free('4r3/8/8/8/8/8/8/4K3'), show: go(60, 59) },
    { find: 'check', start: free('8/8/8/8/3R4/8/5PPP/r5K1'), show: go(35, 59) },
    { find: 'check', start: free('8/8/8/8/1B6/8/5PPP/4r1K1'), show: go(33, 60) },
  ]),
  lesson('mate', [
    { start: place('6k1/5ppp/8/8/8/8/5PPP/3R2K1'), show: go(59, 3), good: mates },
    { start: place('7k/R7/8/8/8/8/5PPP/1R4K1'), show: go(57, 1), good: mates },
    { start: place('7k/8/6K1/8/8/8/Q7/8'), show: go(48, 0), good: mates },
  ]),
  lesson('castle', [
    { start: castling(1), show: go(60, 62), good: by('castle') },
    { start: castling(2), show: go(60, 58), good: by('castle') },
  ]),
  lesson('promote', [
    { start: free('8/3P4/8/8/8/8/8/8'), show: { ...go(11, 3), promote: 'queen' }, good: (_, m) => !!m.promote },
    { start: free('2r1r3/3P4/8/8/8/8/8/8'), show: { ...go(11, 2), promote: 'queen' }, good: (s, m) => !!m.promote && takes(s, m) },
  ]),
  lesson('enPassant', [
    { ...rush('8/4p3/8/3P4/8/8/8/8', go(12, 28)), show: go(27, 20), good: by('enPassant') },
    { ...rush('8/2p5/8/3P4/8/8/8/8', go(10, 26)), show: go(27, 18), good: by('enPassant') },
  ]),
  lesson('match', [
    { start: place('3k4/8/8/2q5/8/4B3/8/4K3'), show: go(44, 26), good: takes },
  ], place('1r4k1/p4pp1/8/8/3N4/8/3Q1PPP/R5K1')),
]
