import { GLYPHS } from '@/lib/udtData';
import type { SealRef } from '@/sources/types';
import { KINGDOMS } from '@/features/board/boardData';

const LEVELS = ['top', 'middle', 'bottom'];

/** The actions whose glyphs face `side` through an open seal: each costs a hero of that kingdom 1 spirit. */
export const glyphsFacing = (
  side: (typeof KINGDOMS)[number],
  drums: readonly number[],
  open: readonly SealRef[],
): string[] =>
  Object.values(GLYPHS)
    .filter((g) => {
      // A drum's glyphs turn with it, a quarter for each step.
      const at = KINGDOMS.findIndex((k) => k === g.side) + (drums[LEVELS.indexOf(g.level)] ?? 0);
      return KINGDOMS[at % 4] === side && open.some((s) => s.level === g.level && s.side === side);
    })
    .map((g) => g.name);
