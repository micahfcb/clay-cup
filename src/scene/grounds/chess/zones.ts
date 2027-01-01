/** What a lump of clay is. art/chess writes these numbers into the models, and the kit paints them when a match opens. */
export const ZONE = { skin: 1, shirt: 2, shorts: 3, sock: 4, boot: 5, hair: 6, brass: 7, band: 8, steel: 9, felt: 10, white: 11, ink: 12, number: 13, mouth: 14, ballLight: 15, ballDark: 16, horse: 17, mane: 18, glove: 19, tower: 20, hollow: 21, trim: 22, keeper: 23, muzzle: 24, cloth: 25, gem: 26, leather: 27, wood: 28, sign: 29, plain: 30, skirt: 31, badge: 32, hat: 33, hatband: 34 } as const
export type Zone = (typeof ZONE)[keyof typeof ZONE]
/** Height of the base that every figure stands on. */
export const FOOT = 0.13
