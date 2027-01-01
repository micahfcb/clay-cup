/** The order of the signs in public/ui/signs.webp. art/ui/bake.ts draws them in this order. */
export const SIGN_ORDER = ['play', 'undo', 'again', 'hint', 'help', 'pause', 'home', 'back', 'next', 'check', 'cross', 'turn', 'effects', 'music', 'voice', 'settings', 'learn', 'swap', 'up', 'down', 'slash', 'plus'] as const
export type SignName = (typeof SIGN_ORDER)[number]
export const SIGN_COLS = 7
