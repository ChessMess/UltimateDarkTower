/** Covenant's Monuments on the board: a foundation is a marker, and a built one is the board's own monument token. */
import { BOARD_LOCATIONS, GAME_RULES } from '@/lib/udtData';
import { buildingAt, markersAt, monumentAt, type BoardState } from 'ultimatedarktowerboard';

const FOUNDATION = 'foundation-';
export const foundationId = (monument: string): string => FOUNDATION + monument;
/** Which Monument a marker is the foundation of. */
export const foundationOf = (marker: string): string | undefined =>
  marker.startsWith(FOUNDATION) ? marker.slice(FOUNDATION.length) : undefined;

/** The Monument whose foundation is at `location`. It's no building until it's built: it takes no skulls. */
export const foundationAt = (state: BoardState, location: string): string | undefined =>
  markersAt(state, location).map(foundationOf).find(Boolean);

/** Whether skulls can go on `location`: there's a building, which the Colossus takes with it when it moves. */
export const takesSkulls = (state: BoardState, location: string): boolean =>
  state.tokens[location]?.typeId === 'building' && !foundationAt(state, location);

/** The one Monument whose card lets it move, to a space with no building. */
export const COLOSSUS = 'colossus-of-bjorn';
export const colossusFits = (state: BoardState, location: string): boolean =>
  !foundationAt(state, location) &&
  (state.tokens[location]?.typeId !== 'building' || buildingAt(state, location).destroyed);

/** Where a Monument stands, built. */
export const builtAt = (state: BoardState, monument: string): string | undefined =>
  BOARD_LOCATIONS.find((l) => monumentAt(state, l.name) === monument)?.name;

/** The offerings that build a Monument, and the most a foundation holds. */
export const OFFERINGS = GAME_RULES.offeringsPerMonument;
export const offeringsFor = (state: BoardState, monument: string): number =>
  (state.meta?.offerings as Record<string, number> | undefined)?.[monument] ?? 0;
