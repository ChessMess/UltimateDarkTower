// The full-size board as WebP only — see ./index.ts for why this is a separate module.

/**
 * The full 4096² board, transparent corners and all, at about a fifth of the PNG's size (~4 MB): the one for
 * a page that has to load it.
 *
 * Regenerate from `board.png` in a browser: draw it on a canvas, then `toBlob(…, 'image/webp', 0.94)`.
 */
export const boardWebp: string = new URL('../../board/board.webp', import.meta.url).href;
