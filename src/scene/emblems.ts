/** The order of the emblems in public/textures/emblems.webp, which art/emblems.mjs draws. */
export const EMBLEMS = ['lizard', 'lion', 'arrow', 'umbrella', 'shipwheel', 'clock', 'pretzel', 'bolt', 'balloon', 'zebra', 'moon', 'flame']
/** Place in the picture of the emblems for a point of the field. u and v go from 0 to 1, v points down. */
export function emblemAt(name: string, u: number, v: number): [number, number] {
  const i = Math.max(EMBLEMS.indexOf(name), 0), keep = (x: number) => Math.min(Math.max(x, 0.012), 0.988)
  return [((i % 4) + keep(u)) / 4, 1 - (Math.floor(i / 4) + keep(v)) / 3]
}
