/**
 * Alliances: the four guilds and the influence all heroes share. Like the decks, these work on the whole session and
 * each returns a new one, or the same one where a change can't be made. Costs and effects are up to the players.
 */
import { buildingAt, skullsAt, type BoardState } from 'ultimatedarktowerboard';
import { BOARD_LOCATIONS, COMPANION_CARDS } from '@/lib/udtData';
import { shuffled } from './decks';
import { withListAdded } from './playerBoard';
import type { GameSession, GuildId, Guilds, GuildSeat, Kingdom } from './types';

/** Each guild's hall is the building of this kind in whichever kingdom the guild was dealt. */
export const GUILDS: readonly { id: GuildId; name: string; hall: string }[] = [
  { id: 'arcane-scouts', name: 'Arcane Scouts', hall: 'Citadel' },
  { id: 'paladins-order', name: 'Paladins Order', hall: 'Sanctuary' },
  { id: 'druids-circle', name: 'Druids Circle', hall: 'Village' },
  { id: 'thieves-guild', name: 'Thieves Guild', hall: 'Bazaar' },
];
const KINGDOMS: readonly Kingdom[] = ['north', 'east', 'south', 'west'];
/** What each guild board says for ranks 1 to 4, on its easier A side and harder B side. */
const GUILD_EFFECTS: Record<GuildId, Record<'A' | 'B', readonly string[]>> = {
  'arcane-scouts': {
    A: [
      'If you start your movement in this kingdom, your base move is -1.',
      'You cannot spend spirit to double your base move.',
      'If you start your movement in this kingdom, your base move is +1.',
      'At the start of your turn, you may place your hero on any space.',
    ],
    B: [
      'You cannot spend potions.',
      'You cannot spend more than 1 potion per turn.',
      'After you Reinforce, gain 1 potion.',
      'After you Reinforce, gain 2 potions.',
    ],
  },
  'paladins-order': {
    A: [
      'You cannot Cleanse.',
      'You must spend 1 spirit to Cleanse.',
      'After you Cleanse, gain +1 spirit.',
      'After you Cleanse, gain +2 spirit.',
    ],
    B: [
      'At the end of your turn, lose 3 warriors.',
      'At the end of the month, lose 6 warriors.',
      'At the end of your turn, gain 3 warriors.',
      'At the end of the month, double the number of warriors you have.',
    ],
  },
  'druids-circle': {
    A: [
      'You cannot take a Banner action.',
      'You must spend 1 spirit to take your Banner action.',
      'When you take your Banner action, you may spend 1 spirit to take it twice.',
      'When you take your Banner action, all other heroes in this kingdom may take your Banner action.',
    ],
    B: [
      'Spaces have no terrain type.',
      'Your champion virtue has no effect.',
      '+2 Wild Advantages in grasslands.',
      'Spaces have all terrain types.',
    ],
  },
  'thieves-guild': {
    A: [
      'Treasures cost +2 spirit.',
      'Treasures cost +1 spirit.',
      'Treasures cost 1 less spirit.',
      'When you Reinforce to gain a treasure, also gain the top card of the treasure deck.',
    ],
    B: [
      'At the end of your turn, lose 1 item.',
      'At the end of the month, lose 1 item.',
      'After you Reinforce, gain 1 gear.',
      'Double all values on your gear.',
    ],
  },
};
export const STARTING_INFLUENCE = 8;
export const TOP_RANK = 4;

/** The guilds dealt to the kingdoms, each with its three companions dealt to ranks 2 to 4. */
export function createGuilds(): Guilds {
  const kingdoms = shuffled(KINGDOMS) as Kingdom[];
  const seat = (i: number): GuildSeat => ({
    kingdom: kingdoms[i],
    rank: 1,
    companions: shuffled(
      COMPANION_CARDS.filter((c) => c.guild === GUILDS[i].name).map((c) => c.name),
    ),
  });
  return {
    influence: STARTING_INFLUENCE,
    seats: Object.fromEntries(GUILDS.map(({ id }, i) => [id, seat(i)])) as Guilds['seats'],
  };
}

function areGuilds(v: Partial<Guilds> | undefined): v is Guilds {
  const seats = GUILDS.map(({ id }) => v?.seats?.[id]);
  return (
    Number.isInteger(v?.influence) &&
    new Set(seats.map((s) => s?.kingdom)).size === KINGDOMS.length &&
    seats.every(
      (s) =>
        s &&
        KINGDOMS.includes(s.kingdom) &&
        Number.isInteger(s.rank) &&
        s.rank >= 1 &&
        s.rank <= TOP_RANK &&
        Array.isArray(s.companions) &&
        s.companions.length === TOP_RANK - 1 &&
        s.companions.every((c) => c === null || typeof c === 'string'),
    )
  );
}

/** Give a loaded Alliances game the guilds it lacks: the first ones saved had none. */
export const withGuilds = (session: GameSession): GameSession =>
  session.config.expansions.includes('alliances') && !areGuilds(session.guilds)
    ? { ...session, guilds: createGuilds() }
    : session;

export const hallOf = (id: GuildId, { kingdom }: GuildSeat): string => {
  const { hall } = GUILDS.find((g) => g.id === id)!;
  return BOARD_LOCATIONS.find((l) => l.kingdom === kingdom && l.building === hall)!.name;
};

/** The guild whose hall is at this location, if any. */
export const guildAt = (guilds: Guilds | undefined, location: string) =>
  guilds && GUILDS.find(({ id }) => hallOf(id, guilds.seats[id]) === location);

/** The side of its board a guild uses, and what that says for each rank. */
export const effectsOf = (id: GuildId, { side }: GuildSeat): readonly string[] =>
  GUILD_EFFECTS[id][side === 'B' ? 'B' : 'A'];

/** The companion waiting at a guild's present rank. */
export const companionWaiting = ({ rank, companions, fallen }: GuildSeat): string | null =>
  (!fallen && companions[rank - 2]) || null;

/** What the heroes gain at a month's end: 1 for each building that stands with no skulls. */
export const monthEndInfluence = (board: BoardState): number =>
  BOARD_LOCATIONS.filter(
    (l) => l.building && !buildingAt(board, l.name).destroyed && skullsAt(board, l.name) === 0,
  ).length;

export const addInfluence = (session: GameSession, delta: number): GameSession =>
  session.guilds
    ? {
        ...session,
        guilds: {
          ...session.guilds,
          influence: Math.max(0, session.guilds.influence + delta),
        },
      }
    : session;

function withSeat(
  session: GameSession,
  id: GuildId,
  fn: (seat: GuildSeat) => GuildSeat,
): GameSession {
  const { guilds } = session;
  if (!guilds) return session;
  return {
    ...session,
    guilds: { ...guilds, seats: { ...guilds.seats, [id]: fn(guilds.seats[id]) } },
  };
}

export const setSide = (session: GameSession, id: GuildId, side: 'A' | 'B'): GameSession =>
  withSeat(session, id, (seat) => ({ ...seat, side: side === 'B' ? 'B' : undefined }));

/** Once its hall has fallen a guild's rank can't rise, even if the hall is rebuilt. */
export const changeRank = (session: GameSession, id: GuildId, delta: 1 | -1): GameSession =>
  withSeat(session, id, (seat) =>
    seat.fallen && delta > 0
      ? seat
      : { ...seat, rank: Math.min(TOP_RANK, Math.max(1, seat.rank + delta)) },
  );

/** A hero takes the companion at the guild's rank. The place stays empty, so none joins there twice. */
export function recruit(session: GameSession, id: GuildId, heroId: string): GameSession {
  const seat = session.guilds?.seats[id];
  const name = seat && companionWaiting(seat);
  if (!name || !session.playerBoards.some((pb) => pb.heroId === heroId)) return session;
  return {
    ...withSeat(session, id, (s) => ({
      ...s,
      companions: s.companions.map((c) => (c === name ? null : c)),
    })),
    playerBoards: session.playerBoards.map((pb) =>
      pb.heroId === heroId ? withListAdded(pb, 'companions', name) : pb,
    ),
  };
}

/** The hall fell: rank 1 from now on, and its companions leave. They're only hidden, so a slip can be undone. */
export const setFallen = (session: GameSession, id: GuildId, fallen: boolean): GameSession =>
  withSeat(session, id, (seat) => ({ ...seat, fallen, rank: fallen ? 1 : seat.rank }));
