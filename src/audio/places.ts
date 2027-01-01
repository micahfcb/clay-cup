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
}
/** A place without its own piece keeps the music of the menu. */
export const pieceOf = (place: Place): Piece => PLACES[place] ?? PLACES.menu
