/** The music of each place, as data. A new place needs only an entry here. `tests/audio.test.ts` checks every entry. */
import type { GameId } from '../contract.ts'
import type { Piece } from './music.ts'

export type Place = 'menu' | GameId

export const PLACES: { menu: Piece } & Partial<Record<Place, Piece>> = {
  /** The workshop: a slow waltz for wood and strings. Its first three notes, 5 6 8, are also in the win. */
  menu: {
    key: 67, bpm: 98, beats: 3, low: 59,
    sections: {
      A: { chords: '1 6m7 4M7 5s 1 3m7 4M7 5', tune: '5 . 6 . 8 . | 6 . . . 5 . | 6 . . . 8 . | 9 . . . . . | 10 . 9 . 8 . | 7 . . . 5 . | 6 . 8 . 6 . | 5 . . . . .' },
      B: { chords: '4M7 5 3m7 6m7 2m7 5 1 1', tune: '8 . . 10 . . | 9 . . 7 . . | 10 . . 7 . . | 8 . . . . . | 6 . 4 . 6 . | 9 . . 7 . . | 8 . . . . . | . . . . . .' },
      C: { chords: '6m7 4M7 1 5s 6m7 4M7 2m7 5s', tune: '. . . . 10 . | 8 . . . . . | . . . . 5 . | 5 . . . . . | . . . . 10 . | 12 . . . 10 . | 9 . . 8 . . | 5 . . . . .' },
    },
    parts: {
      guitar: { instrument: 'nylon', play: 'chords', level: 0.5, patterns: ['0.2.3.', '0.3.2.', '0.1.3.', '0.23..'] },
      wood: { instrument: 'marimba', play: 'tune', level: 0.5 },
      string: { instrument: 'nylon', play: 'tune', level: 0.62 },
      bells: { instrument: 'bell', play: 'chords', shift: 12, level: 0.11, patterns: ['....3.', '......', '..4...'] },
      pulse: { instrument: 'bass', play: 'bass', level: 0.4, patterns: ['0.5.5.'], late: true },
    },
    form: [['C', 'guitar'], ['A', 'guitar wood'], ['B', 'guitar wood bells'], ['C', 'guitar bells'], ['A', 'guitar string'], ['B', 'guitar string bells'], ['A', 'guitar wood bells'], ['C', 'guitar wood']],
  },

  /** Street court in late sun: a lazy guitar, a wooden tune, a soft shaker. */
  checkers: {
    key: 62, bpm: 92, beats: 4, swing: 0.3, low: 57,
    sections: {
      A: { chords: '1M7 6m7 2m7 57 1M7 3m7 4M7 5s', tune: '5 . 6 8 . . 6 . | 5 . 3 . . . . . | 4 . 5 6 . . 5 . | 2 . . . . . . . | 5 . 6 8 . . 9 . | 10 . 9 . 7 . . . | 8 . 6 . 5 . 4 . | 5 . . . . . . .' },
      B: { chords: '4M7 5 3m7 6m7 2m7 57 1M7 16', tune: '6 . . 8 . . 10 . | 9 . . 7 . 5 . . | 10 . . 9 . 7 . . | 8 . . 6 . . . . | 4 . 6 . 9 . 8 . | 7 . 5 . 2 . . . | 3 . 5 . 8 . . . | . . . . . . . .' },
      C: { chords: '6m7 4M7 1 5s 6m7 4M7 2m7 5s', tune: '10 . . . . . 8 . | 6 . . . . . . . | 5 . . . . . 3 . | 2 . . . . . . . | 10 . . . 9 . 8 . | 6 . . . . . 8 . | 9 . 8 . 6 . 4 . | 5 . . . . . . .' },
      end: { chords: '1M7 4M7 1M7 5s' },
    },
    parts: {
      guitar: { instrument: 'nylon', play: 'chords', level: 0.5, patterns: ['0..1..2...3.2...', '0..2..3...1.....', '0..1..3..2......', '0..3..2...1...2.'] },
      wood: { instrument: 'marimba', play: 'tune', level: 0.55 },
      string: { instrument: 'nylon', play: 'tune', level: 0.66 },
      shaker: { instrument: 'shaker', play: 'beat', level: 0.1, patterns: ['..o.x.o...o.x.o.', '..o.x.....o.x.oo', '....x.o...o.x...'] },
      box: { instrument: 'tap', play: 'beat', level: 0.16, patterns: ['x.........x.....', 'x......o..x.....'] },
      run: { instrument: 'shaker', play: 'beat', level: 0.13, patterns: ['XoxoXoxoXoxoXoxo'], late: true },
      drum: { instrument: 'tap', play: 'beat', level: 0.21, patterns: ['X..x..x.X..x..x.', 'X..x..x.X..x.xx.'], late: true },
      pulse: { instrument: 'bass', play: 'bass', level: 0.4, patterns: ['0..0..5.0..0..5.'], late: true },
    },
    form: [['end', 'guitar'], ['A', 'guitar wood shaker'], ['C', 'guitar shaker'], ['B', 'guitar wood shaker box'], ['A', 'guitar string shaker box'], ['C', 'guitar wood'], ['B', 'guitar string shaker'], ['end', 'guitar shaker']],
  },

  /** Beach at noon: a light bossa guitar, a marimba that answers the waves, a shaker like sand. */
  mancala: {
    key: 65, bpm: 108, beats: 4, swing: 0.1, low: 57,
    sections: {
      A: { chords: '1M7 1M7 2m7 57 1M7 6m7 2m7 5s', tune: '5 . . 6 . . 8 . | . . 7 . 5 . . . | 4 . . 6 . . 9 . | . . 7 . 5 . . . | 3 . . 5 . . 8 . | . . 10 . 8 . 6 . | 9 . . 8 . . 6 . | 5 . . . . . . .' },
      B: { chords: '4M7 4M7 3m7 6m7 2m7 57 1M7 1M7', tune: '10 . . 8 . . 6 . | . . 8 . 10 . . . | 9 . . 7 . . 5 . | . . 6 . 8 . . . | 6 . . 4 . . 9 . | . . 7 . 9 . 11 . | 10 . . . . . 8 . | . . . . . . . .' },
      C: { chords: '6m7 2m7 5s 1M7 6m7 2m7 5s 57', tune: '. . 10 . . . 8 . | 6 . . . . . . . | . . 9 . . . 8 . | 5 . . . . . . . | . . 12 . . . 10 . | 9 . . . 8 . . . | . . 9 . . . 8 . | 7 . . . . . . .' },
      wave: { chords: '1M7 4M7 1M7 5s' },
    },
    parts: {
      guitar: { instrument: 'nylon', play: 'chords', level: 0.48, patterns: ['0..2..3...2..1..', '0..1..2...3.....', '0..3..1...2..3..', '0.....2..3..1...'] },
      wood: { instrument: 'marimba', play: 'tune', level: 0.56 },
      high: { instrument: 'marimba', play: 'chords', shift: 12, level: 0.2, patterns: ['....3.....2.....', '..2.....3.......', '......1...3.....'] },
      string: { instrument: 'nylon', play: 'tune', level: 0.62 },
      sand: { instrument: 'shaker', play: 'beat', level: 0.1, patterns: ['x...o...x...o...', 'x...o...x..oo...', 'x.......x...o...'] },
      run: { instrument: 'shaker', play: 'beat', level: 0.13, patterns: ['XooxXooxXooxXoox'], late: true },
      drum: { instrument: 'tap', play: 'beat', level: 0.2, patterns: ['x..x..x...x.x...', 'x..x..x...x..x..'], late: true },
      pulse: { instrument: 'bass', play: 'bass', level: 0.4, patterns: ['0.....5.5.....0.', '0.....5.5.......'], late: true },
    },
    form: [['wave', 'guitar sand'], ['A', 'guitar wood sand'], ['B', 'guitar wood high'], ['C', 'guitar string sand'], ['A', 'guitar string high sand'], ['wave', 'guitar high'], ['B', 'guitar wood sand'], ['C', 'guitar wood high']],
  },

  /** Goal mouth under a floodlight: an evening that waits. Slow strings, bells high up, a marimba that asks. */
  four: {
    key: 65, bpm: 84, beats: 4, low: 58,
    sections: {
      A: { chords: '1 6m7 4M7 5s 1 3m7 2m7 5s', tune: '. . 5 . 3 . 5 . | 6 . . . . . . . | . . 6 . 5 . 6 . | 8 . . . . . . . | . . 8 . 7 . 5 . | 3 . . . . . 2 . | 4 . . . 6 . . . | 5 . . . . . . .' },
      B: { chords: '6m7 3m7 4M7 1 6m7 3m7 2m7 5s', tune: '10 . . . 8 . 6 . | 7 . . . 5 . . . | 6 . 8 . 9 . 8 . | 5 . . . . . . . | 10 . . . 12 . 10 . | 9 . . . 7 . . . | 6 . . . 4 . 6 . | 5 . . . . . . .' },
      C: { chords: '4M7 5s 4M7 5s 6m7 5s 4M7 5s' },
    },
    parts: {
      guitar: { instrument: 'nylon', play: 'chords', level: 0.48, patterns: ['0.1.2.3.', '0.2.3.1.', '0..2.3..', '0.1.3...'] },
      wood: { instrument: 'marimba', play: 'tune', level: 0.55 },
      string: { instrument: 'nylon', play: 'tune', level: 0.64 },
      bells: { instrument: 'bell', play: 'chords', shift: 12, level: 0.12, patterns: ['......3.', '........', '...4....', '......2.'] },
      shaker: { instrument: 'shaker', play: 'beat', level: 0.08, patterns: ['..o...x.', '..o...o.', '......x.'] },
      drum: { instrument: 'tap', play: 'beat', level: 0.2, patterns: ['X..x..x.', 'X..x.xx.'], late: true },
      pulse: { instrument: 'bass', play: 'bass', level: 0.42, patterns: ['0.0.0.5.', '0.0.5.0.'], late: true },
    },
    form: [['C', 'guitar bells'], ['A', 'guitar wood'], ['B', 'guitar wood bells'], ['C', 'guitar bells shaker'], ['A', 'guitar string shaker'], ['B', 'guitar string bells shaker'], ['C', 'guitar'], ['A', 'guitar wood bells']],
  },

  /** Schoolyard in the late morning: a skipping song on wood, with claps. */
  tictactoe: {
    key: 64, bpm: 116, beats: 4, swing: 0.2, low: 59,
    sections: {
      A: { chords: '1 4 1 5 1 4 5 1', tune: '5 5 6 5 3 . 5 . | 6 6 8 6 4 . . . | 5 5 6 5 3 . 1 . | 2 . 3 . 2 . . . | 5 5 6 5 3 . 5 . | 8 . 6 . 4 . 6 . | 7 . 5 . 2 . 4 . | 3 . 1 . . . . .' },
      B: { chords: '6m7 4 1 5 6m7 4 5s 1', tune: '8 . 6 . 8 . 10 . | 8 . . 6 4 . . . | 5 . 3 . 5 . 8 . | 7 . . . 5 . . . | 8 . 6 . 8 . 10 . | 11 . 10 . 8 . 6 . | 5 . 8 . 9 . 7 . | 8 . . . . . . .' },
      C: { chords: '1 6m7 4 5 1 6m7 2m7 5s' },
    },
    parts: {
      guitar: { instrument: 'nylon', play: 'chords', level: 0.46, patterns: ['0..2.2..0..3.2..', '0..3.2..0..2....', '0..2.3..0..2.1..'] },
      wood: { instrument: 'marimba', play: 'tune', level: 0.56 },
      string: { instrument: 'nylon', play: 'tune', level: 0.6 },
      claps: { instrument: 'tap', play: 'beat', level: 0.13, patterns: ['....x.......x...', '....x.......x.o.', '....x.....o.x...'] },
      shaker: { instrument: 'shaker', play: 'beat', level: 0.08, patterns: ['x.o.x.o.x.o.x.o.', 'x.o.x.o.x...x.o.'] },
      bells: { instrument: 'bell', play: 'chords', shift: 12, level: 0.1, patterns: ['....3...', '........', '......4.'] },
      drum: { instrument: 'tap', play: 'beat', level: 0.2, patterns: ['X..x..x.X..x..x.', 'X..x..x.X.xx..x.'], late: true },
      pulse: { instrument: 'bass', play: 'bass', level: 0.4, patterns: ['0..0..5.0..0..5.'], late: true },
    },
    form: [['C', 'guitar claps'], ['A', 'guitar wood'], ['B', 'guitar wood claps'], ['C', 'guitar bells'], ['A', 'guitar wood claps'], ['B', 'guitar string bells'], ['C', 'guitar shaker'], ['A', 'guitar string claps']],
  },
  /** Training ground on a fresh morning: a light skipping step, wood first, a whistle of bells. */
  ludo: {
    key: 65, bpm: 108, beats: 4, swing: 0.18, low: 57,
    sections: {
      A: { chords: '1 5 6m 4 1 5 4 1', tune: '1 . 3 . 5 . 3 . | 2 . 5 . 7 . . . | 8 . 6 . 3 . 5 . | 6 . . . 4 . . . | 5 . 3 . 1 . 3 . | 2 . 5 . 2 . . . | 4 . 6 . 5 . 2 . | 1 . . . . . . .' },
      B: { chords: '4 5 3m 6m 2m 5 1 1', tune: '6 . 8 . 6 . 4 . | 5 . 7 . 9 . . . | 7 . 5 . 3 . . . | 6 . 5 . 3 . . . | 4 . 6 . 8 . 6 . | 7 . 5 . 2 . . . | 3 . . 2 1 . . . | . . . . . . . .' },
      C: { chords: '6m 3m 4 1 6m 3m 2m 5s', tune: '10 . . . 8 . . . | 7 . . . 5 . . . | 6 . . . 8 . . . | 5 . . . . . . . | 10 . . . 8 . . . | 7 . . . 5 . . . | 4 . . . 6 . . . | 5 . . . . . . .' },
      end: { chords: '1 4 1 5s' },
    },
    parts: {
      pluck: { instrument: 'nylon', play: 'chords', level: 0.44, patterns: ['0.2.1.2.', '0.3.2.3.', '0.2.3.1.'] },
      wood: { instrument: 'marimba', play: 'tune', level: 0.58 },
      string: { instrument: 'nylon', play: 'tune', level: 0.62 },
      bells: { instrument: 'bell', play: 'chords', shift: 12, level: 0.1, patterns: ['......3.', '....2...', '........'] },
      step: { instrument: 'shaker', play: 'beat', level: 0.1, patterns: ['o.x.o.x.', 'o.x.o.xo'] },
      box: { instrument: 'tap', play: 'beat', level: 0.15, patterns: ['x...x...', 'x...x..o'] },
      run: { instrument: 'shaker', play: 'beat', level: 0.13, patterns: ['XoxoXoxoXoxoXoxo'], late: true },
      pulse: { instrument: 'bass', play: 'bass', level: 0.4, patterns: ['0.5.0.5.'], late: true },
    },
    form: [['end', 'pluck'], ['A', 'pluck wood step'], ['B', 'pluck wood step'], ['C', 'pluck bells'], ['A', 'pluck string step box'], ['B', 'pluck wood bells step box'], ['C', 'pluck string'], ['end', 'pluck bells']],
  },

  /** Table in the team bus: an easy shuffle that rolls along. */
  dominoes: {
    key: 60, bpm: 84, beats: 4, swing: 0.6, low: 55,
    sections: {
      A: { chords: '16 16 46 1 2m7 57 1 57', tune: '. . 5 6 8 . 6 . | 5 . 3 . . . . . | . . 6 8 9 . 8 . | 5 . . . . . . . | . . 4 5 6 . 8 . | 7 . 5 . 2 . . . | 3 . 2 . 1 . . . | . . . . . . . .' },
      B: { chords: '4M7 3m7 2m7 1M7 4M7 3m7 2m7 5s', tune: '6 . 8 . 10 . 8 . | 7 . 5 . . . . . | 6 . 4 . 6 . 8 . | 5 . . . . . . . | 6 . 8 . 10 . 8 . | 7 . 5 . 3 . . . | 4 . . 6 . . 9 . | 8 . . . 7 . . .' },
      end: { chords: '16 46 16 57' },
    },
    parts: {
      guitar: { instrument: 'nylon', play: 'chords', level: 0.48, patterns: ['0...2...5...3...', '0...3..25...2...', '0...2...5..32...'] },
      wood: { instrument: 'marimba', play: 'tune', level: 0.5 },
      string: { instrument: 'nylon', play: 'tune', level: 0.62 },
      wheels: { instrument: 'shaker', play: 'beat', level: 0.09, patterns: ['o..ox..oo..ox..o', 'o..ox...o..ox..o'] },
      knock: { instrument: 'tap', play: 'beat', level: 0.14, patterns: ['....x.......x...', '....x.......x..o'] },
      pulse: { instrument: 'bass', play: 'bass', level: 0.42, patterns: ['0...5...0...5...'], late: true },
      run: { instrument: 'shaker', play: 'beat', level: 0.13, patterns: ['X.xoX.xoX.xoX.xo'], late: true },
    },
    form: [['end', 'guitar wheels'], ['A', 'guitar wood wheels'], ['B', 'guitar wood wheels'], ['A', 'guitar string wheels knock'], ['B', 'guitar string wheels knock'], ['end', 'guitar wheels']],
  },

  /** Rooftop in the evening: a slow guitar in a minor mood, far bells over the city. */
  morris: {
    key: 67, bpm: 72, beats: 4, swing: 0.1, low: 55,
    sections: {
      A: { chords: '6m7 4M7 1M7 5s 6m7 4M7 2m7 3m7', tune: '3 . . . 6 . 5 . | 3 . . . 1 . . . | 2 . 3 . 5 . . . | 2 . . . . . . . | 3 . . . 6 . 8 . | 6 . . . 5 . 3 . | 4 . . . 2 . . . | 3 . . . . . . .' },
      B: { chords: '4M7 5 3m7 6m7 4M7 5 6m7 6m7', tune: '8 . . . 6 . 5 . | 7 . . . 5 . . . | 7 . 5 . 3 . . . | 5 . . . 3 . . . | 6 . . . 8 . 10 . | 9 . . . 7 . 5 . | 6 . . . . . . . | . . . . . . . .' },
      end: { chords: '6m7 4M7 6m7 5s' },
    },
    parts: {
      guitar: { instrument: 'nylon', play: 'chords', level: 0.5, patterns: ['0.2.3.4.', '0.3.2.4.', '0.2.4.3.'] },
      string: { instrument: 'nylon', play: 'tune', level: 0.64 },
      wood: { instrument: 'marimba', play: 'tune', level: 0.42, shift: -12 },
      bells: { instrument: 'bell', play: 'chords', shift: 12, level: 0.12, patterns: ['....3...', '........', '......2.', '..4.....'] },
      air: { instrument: 'shaker', play: 'beat', level: 0.07, patterns: ['..o...o.', '..o.....'] },
      pulse: { instrument: 'bass', play: 'bass', level: 0.4, patterns: ['0..5..0.'], late: true },
      run: { instrument: 'tap', play: 'beat', level: 0.15, patterns: ['X..x..x.', 'X..x.xx.'], late: true },
    },
    form: [['end', 'guitar'], ['A', 'guitar string'], ['B', 'guitar string bells'], ['A', 'guitar wood bells air'], ['B', 'guitar string air'], ['end', 'guitar bells']],
  },
  /** Snow pitch under a grey sky: a music box in slow three, far apart notes, warm strings of a guitar below. */
  reversi: {
    key: 69, bpm: 88, beats: 3, low: 57,
    sections: {
      A: { chords: '1M7 5 6m7 3m7 4M7 1M7 2m7 5s', tune: '. . 10 . 8 . | 9 . . . 7 . | . . 8 . 10 . | 7 . . . . . | . . 6 . 8 . | 10 . . . 8 . | 9 . 8 . 6 . | 5 . . . . .' },
      B: { chords: '4M7 5 3m7 6m7 2m7 5 1M7 1M7', tune: '8 . 10 . 12 . | 11 . . . 9 . | 7 . 9 . 10 . | 8 . . . . . | 6 . 8 . 9 . | 7 . . . 9 . | 8 . . . . . | . . . . 5 .' },
      C: { chords: '6m7 4M7 1M7 5s 6m7 4M7 2m7 5s', tune: '. . . . 8 . | 10 . . . . . | . . . . 5 . | 8 . . . . . | . . . . 10 . | 12 . . . . . | . . 9 . 6 . | 5 . . . . .' },
    },
    parts: {
      box: { instrument: 'bell', play: 'tune', level: 0.3 },
      drops: { instrument: 'bell', play: 'chords', shift: 12, level: 0.1, patterns: ['..3...', '....2.', '.....3', '..1...'] },
      guitar: { instrument: 'nylon', play: 'chords', level: 0.44, patterns: ['0.1.2.', '0.2.3.', '0.1.3.', '0..2..'] },
      wood: { instrument: 'marimba', play: 'tune', level: 0.5 },
      low: { instrument: 'bass', play: 'bass', level: 0.36, patterns: ['0.....', '0...5.'] },
      shaker: { instrument: 'shaker', play: 'beat', level: 0.07, patterns: ['..x.x.', '..x.xo'], late: true },
    },
    form: [['C', 'guitar drops'], ['A', 'guitar box'], ['B', 'guitar box low'], ['C', 'guitar drops low'], ['A', 'guitar wood drops low'], ['B', 'guitar wood drops low'], ['C', 'guitar box'], ['A', 'guitar box drops low']],
  },
}
/** A place without its own piece keeps the music of the menu. */
export const pieceOf = (place: Place): Piece => PLACES[place] ?? PLACES.menu
