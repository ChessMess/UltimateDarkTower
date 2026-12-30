/**
 * The shuffled decks: treasures with their face-up market, potions and corruptions. A card is in a deck, in the
 * market or with a hero, so these work on the whole session. Each returns a new one, or the same one where a move
 * can't be made. Like the rest of the table they keep no rules but the piles': who may take what is up to the players.
 */
import { withResource } from './playerBoard';
import { CORRUPTIONS, GAME_RULES, HERO_BY_ID, POTIONS_AND_GEAR, TREASURES } from '@/lib/udtData';
import { corruptionLoss } from './playerBoard';
import type { Deck, DeckKey, Decks, ExpansionId, GameSession, PlayerBoard } from './types';

/** One more where an expansion's treasures join the base game's. */
const marketSize = (expansions: readonly ExpansionId[]) =>
  expansions.length ? GAME_RULES.marketWithExpansion : GAME_RULES.market;
/**
 * The most a hero can take. The corruption that ends the game is the last. A 5th treasure may be taken, and then one
 * must be lost.
 */
export const handCap = (key: DeckKey, heroId: string): number =>
  key === 'corruptions' ? corruptionLoss(heroId) : Infinity;

/** Every card of a deck, once per copy: the base game's, and those of the expansions in play. */
export function fullDeck(key: DeckKey, expansions: readonly ExpansionId[] = []): string[] {
  if (key === 'potions')
    return POTIONS_AND_GEAR.filter((p) => p.kind === 'potion').flatMap((p) =>
      Array<string>(p.count).fill(p.name),
    );
  return (key === 'treasures' ? TREASURES : CORRUPTIONS)
    .filter((c) => c.source === 'base' || expansions.some((e) => e === c.source))
    .map((c) => c.name);
}

/** The charges each wand starts with, from its card. */
const STARTING_CHARGES = new Map(
  TREASURES.flatMap((t) => (t.charges ? [[t.name, t.charges] as const] : [])),
);

/** The charges on a hero's treasure; undefined for one that takes none. */
export function chargesOn(pb: PlayerBoard, treasure: string): number | undefined {
  const start = STARTING_CHARGES.get(treasure);
  return start === undefined ? undefined : (pb.charges?.[treasure] ?? start);
}

export function withCharges(pb: PlayerBoard, treasure: string, delta: number): PlayerBoard {
  const now = chargesOn(pb, treasure);
  if (now === undefined) return pb;
  return { ...pb, charges: { ...pb.charges, [treasure]: Math.max(0, now + delta) } };
}

export function shuffled(cards: readonly string[]): string[] {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const without = (cards: readonly string[], i: number) => cards.filter((_, at) => at !== i);

/** Fill the market's empty places from the top of the deck. */
function refilled({ draw, market, size }: Deck): Deck {
  const n = Math.max(0, size - market.length);
  return { draw: draw.slice(n), market: [...market, ...draw.slice(0, n)], size };
}

/** A shuffled deck of the cards nobody holds. */
function createDeck(
  key: DeckKey,
  expansions: readonly ExpansionId[],
  held: readonly string[] = [],
): Deck {
  const draw = shuffled(fullDeck(key, expansions));
  for (const card of held) {
    const i = draw.indexOf(card);
    if (i >= 0) draw.splice(i, 1);
  }
  return refilled({ draw, market: [], size: key === 'treasures' ? marketSize(expansions) : 0 });
}

export const createDecks = (expansions: readonly ExpansionId[]): Decks => ({
  treasures: createDeck('treasures', expansions),
  potions: createDeck('potions', expansions),
  corruptions: createDeck('corruptions', expansions),
});

/** The cards heroes begin with: the Undaunted Aegis has 1 random corruption (Iron-Willed). */
export const dealStartingCards = (session: GameSession): GameSession =>
  session.playerBoards
    .flatMap((pb) => Array<string>(HERO_BY_ID[pb.heroId]?.startingCorruptions ?? 0).fill(pb.heroId))
    .reduce((s, heroId) => gainCard(s, 'corruptions', heroId), session);

const areCards = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((c) => typeof c === 'string');

/**
 * Give a loaded game the decks it lacks. Saves from before them have only counts of potions and corruptions, which
 * become that many cards from the top.
 */
export function withDecks(session: GameSession): GameSession {
  type Old = Omit<PlayerBoard, 'potions'> & { potions?: unknown; corruption?: unknown };
  let out: GameSession = {
    ...session,
    // Saves from before there were any have no list.
    config: { ...session.config, expansions: session.config.expansions ?? [] },
    playerBoards: session.playerBoards.map((pb) => {
      const { corruption: _, ...rest } = pb as Old;
      const cards = (v: unknown) => (areCards(v) ? v : []);
      return {
        ...rest,
        treasures: cards(pb.treasures),
        potions: cards(pb.potions),
        corruptions: cards(pb.corruptions),
      };
    }),
  };
  const deck = (key: DeckKey): Deck => {
    const d = session.decks?.[key] as Partial<Deck> | undefined;
    if (d && areCards(d.draw) && areCards(d.market) && Number.isInteger(d.size) && d.size! >= 0)
      return d as Deck;
    return createDeck(
      key,
      out.config.expansions,
      out.playerBoards.flatMap((pb) => pb[key]),
    );
  };
  out = {
    ...out,
    decks: {
      treasures: deck('treasures'),
      potions: deck('potions'),
      corruptions: deck('corruptions'),
    },
  };
  for (const pb of session.playerBoards as unknown as Old[]) {
    for (const [key, n] of [
      ['potions', pb.potions],
      ['corruptions', pb.corruption],
    ] as const)
      if (typeof n === 'number')
        for (let i = 0; i < Math.min(n, 99); i++) out = gainCard(out, key, pb.heroId);
  }
  return out;
}

const withDeck = (session: GameSession, key: DeckKey, deck: Deck): GameSession => ({
  ...session,
  decks: { ...session.decks, [key]: refilled(deck) },
});

const withHand = (session: GameSession, key: DeckKey, heroId: string, hand: string[]) => ({
  ...session,
  playerBoards: session.playerBoards.map((pb) =>
    pb.heroId === heroId ? { ...pb, [key]: hand } : pb,
  ),
});

/** The deck less one card, from the market if it's there; null if it's in neither. */
function pulled(deck: Deck, card: string): Deck | null {
  for (const pile of ['market', 'draw'] as const) {
    const i = deck[pile].indexOf(card);
    if (i >= 0) return { ...deck, [pile]: without(deck[pile], i) };
  }
  return null;
}

/** A hero gains the named card from the market or the deck, or the deck's top card. */
export function gainCard(
  session: GameSession,
  key: DeckKey,
  heroId: string,
  card?: string,
): GameSession {
  const deck = session.decks[key];
  const hand = session.playerBoards.find((pb) => pb.heroId === heroId)?.[key];
  const name = card ?? deck.draw[0];
  if (!hand || hand.length >= handCap(key, heroId) || !name) return session;
  const rest = card === undefined ? { ...deck, draw: deck.draw.slice(1) } : pulled(deck, card);
  return rest ? withHand(withDeck(session, key, rest), key, heroId, [...hand, name]) : session;
}

/** What a treasure from the market costs in spirit. */
export const TREASURE_PRICE = GAME_RULES.treasurePrice;

/** What a card costs is a printed effect, so one step does both: the card and the spirit. */
export function takeTreasure(
  session: GameSession,
  heroId: string,
  card: string,
  price = 0,
): GameSession {
  const spirit = session.playerBoards.find((pb) => pb.heroId === heroId)?.spirit ?? 0;
  if (spirit < price) return session;
  const out = gainCard(session, 'treasures', heroId, card);
  if (out === session || !price) return out;
  return {
    ...out,
    playerBoards: out.playerBoards.map((pb) =>
      pb.heroId === heroId ? withResource(pb, 'spirit', -price) : pb,
    ),
  };
}

/** A hero spends or loses a card: it goes to the bottom of its deck, and a wand's charges to their supply. */
export function loseCard(
  session: GameSession,
  key: DeckKey,
  heroId: string,
  index: number,
): GameSession {
  const hand = session.playerBoards.find((pb) => pb.heroId === heroId)?.[key];
  if (!hand || !(index in hand)) return session;
  const deck = session.decks[key];
  const out = withHand(
    withDeck(session, key, { ...deck, draw: [...deck.draw, hand[index]] }),
    key,
    heroId,
    without(hand, index),
  );
  if (key !== 'treasures') return out;
  const playerBoards = out.playerBoards.map((pb) => {
    if (pb.heroId !== heroId || !pb.charges) return pb;
    const { [hand[index]]: _, ...charges } = pb.charges;
    return { ...pb, charges };
  });
  return { ...out, playerBoards };
}

/** Put a market card on the bottom of the deck; the next one takes its place, if it has one. */
export function returnCard(session: GameSession, key: DeckKey, card: string): GameSession {
  const deck = session.decks[key];
  const i = deck.market.indexOf(card);
  if (i < 0) return session;
  return withDeck(session, key, {
    ...deck,
    market: without(deck.market, i),
    draw: [...deck.draw, card],
  });
}

/** Take a card in the market or deck, or the deck's top card, out of the game. */
export function removeCard(session: GameSession, key: DeckKey, card?: string): GameSession {
  const deck = session.decks[key];
  if (card === undefined)
    return deck.draw.length
      ? withDeck(session, key, { ...deck, draw: deck.draw.slice(1) })
      : session;
  const rest = pulled(deck, card);
  return rest ? withDeck(session, key, rest) : session;
}

/** Isa can empty the market until the next New Wares: its cards go under the deck, and none replace them. */
export function clearMarket(session: GameSession): GameSession {
  const deck = session.decks.treasures;
  return withDeck(session, 'treasures', {
    draw: [...deck.draw, ...deck.market],
    market: [],
    size: 0,
  });
}

/** Change how many cards the market holds. Made smaller, it keeps its cards until the players choose which go. */
export function resizeMarket(session: GameSession, delta: number): GameSession {
  const deck = session.decks.treasures;
  return withDeck(session, 'treasures', { ...deck, size: Math.max(0, deck.size + delta) });
}
