/** Every club has one light and one dark kit, so that two sides always differ in lightness. The main colour `a` covers most of a piece. */
/** The clubs: real names and kit colours, with emblems of our own. Never a real crest, sponsor or maker's logo. */
export type Kit = { /** Main, second and trim colour. */ a: string; b: string; trim: string; pattern: 'plain' | 'stripes' | 'halves' | 'hoop' | 'sash' }
export type Club = { id: string; name: string; short: string; /** The object pressed into the clay as its emblem. */ emblem: string; home: Kit; away: Kit }
const kit = (pattern: Kit['pattern'], a: string, b: string, trim: string): Kit => ({ a, b, trim, pattern })

export const CLUBS: Club[] = [
  { id: 'barcelona', name: 'Barcelona', short: 'BAR', emblem: 'lizard', home: kit('stripes', '#1b4fa8', '#9c1636', '#e9b23c'), away: kit('plain', '#e8c33f', '#1b4fa8', '#9c1636') },
  { id: 'realmadrid', name: 'Real Madrid', short: 'RMA', emblem: 'lion', home: kit('plain', '#f3efe4', '#d9a93a', '#d9a93a'), away: kit('plain', '#3d3a86', '#d9a93a', '#f3efe4') },
  { id: 'atletico', name: 'Atlético Madrid', short: 'ATM', emblem: 'arrow', home: kit('stripes', '#c9252f', '#f1ece2', '#27407f'), away: kit('plain', '#dfeaf2', '#c9252f', '#27407f') },
  { id: 'mancity', name: 'Manchester City', short: 'MCI', emblem: 'umbrella', home: kit('plain', '#93cdf0', '#f4f1ea', '#1f3557'), away: kit('plain', '#22345c', '#7cbbe4', '#f4f1ea') },
  { id: 'liverpool', name: 'Liverpool', short: 'LIV', emblem: 'shipwheel', home: kit('plain', '#c4161f', '#a10f18', '#f0dfae'), away: kit('halves', '#f0ece0', '#1f7f78', '#26262b') },
  { id: 'arsenal', name: 'Arsenal', short: 'ARS', emblem: 'clock', home: kit('hoop', '#d8202b', '#f5f1e8', '#1f2f55'), away: kit('plain', '#edcf4b', '#1f2f55', '#1f2f55') },
  { id: 'bayern', name: 'Bayern', short: 'BAY', emblem: 'pretzel', home: kit('sash', '#cf1528', '#f4efe6', '#f4efe6'), away: kit('plain', '#f4efe6', '#cf1528', '#2b2a30') },
  { id: 'dortmund', name: 'Dortmund', short: 'DOR', emblem: 'bolt', home: kit('hoop', '#f4cf1d', '#1f1e1c', '#1f1e1c'), away: kit('plain', '#26252a', '#f4cf1d', '#f4cf1d') },
  { id: 'paris', name: 'Paris', short: 'PAR', emblem: 'balloon', home: kit('stripes', '#1c2c56', '#1c2c56', '#d02a3a'), away: kit('hoop', '#f3f0ea', '#d02a3a', '#1c2c56') },
  { id: 'juventus', name: 'Juventus', short: 'JUV', emblem: 'zebra', home: kit('stripes', '#f2efe8', '#1d1c1e', '#d6b04a'), away: kit('plain', '#232126', '#e79bb0', '#d6b04a') },
  { id: 'inter', name: 'Inter', short: 'INT', emblem: 'moon', home: kit('stripes', '#1557b0', '#17171c', '#d9b450'), away: kit('plain', '#f1eee6', '#1557b0', '#17171c') },
  { id: 'milan', name: 'Milan', short: 'MIL', emblem: 'flame', home: kit('stripes', '#b9141f', '#1b191b', '#f3eee4'), away: kit('plain', '#f3eee4', '#b9141f', '#1b191b') },
]
export const club = (id: string): Club => CLUBS.find((c) => c.id === id) ?? CLUBS[0]
