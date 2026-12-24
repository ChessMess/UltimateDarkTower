/** Covenant's Monuments on the board: a foundation is a marker, and a built one is the board's own monument token. */
import { BOARD_LOCATIONS } from '@/lib/udtData';
import { markersAt, monumentAt, type BoardState } from 'ultimatedarktowerboard';

const FOUNDATION = 'foundation-';
export const foundationId = (monument: string): string => FOUNDATION + monument;
/** Which Monument a marker is the foundation of. */
export const foundationOf = (marker: string): string | undefined =>
  marker.startsWith(FOUNDATION) ? marker.slice(FOUNDATION.length) : undefined;

/** The Monument whose foundation is at `location`. It's no building until it's built: it takes no skulls. */
export const foundationAt = (state: BoardState, location: string): string | undefined =>
  markersAt(state, location).map(foundationOf).find(Boolean);

/** Where a Monument stands, built. */
export const builtAt = (state: BoardState, monument: string): string | undefined =>
  BOARD_LOCATIONS.find((l) => monumentAt(state, l.name) === monument)?.name;

/** The offerings that build a Monument, and the most a foundation holds. */
export const OFFERINGS = 3;
export const offeringsFor = (state: BoardState, monument: string): number =>
  (state.meta?.offerings as Record<string, number> | undefined)?.[monument] ?? 0;
