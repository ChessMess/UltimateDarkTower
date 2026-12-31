/**
 * How many advantages a hero has in a battle, read from what their cards say.
 *
 * Every card words it alike: "+2 Wild Advantages in forests." So the words are the data, and `CONDITIONS` says what each
 * "in forests" means on this board. A sentence that asks for something first ("Spend to gain…") is only offered, never
 * counted. `advantages.test.ts` fails when a card says something this doesn't know.
 */
import {
  markersAt,
  monumentAt,
  neighborsOf,
  skullsAt,
  type BoardState,
} from 'ultimatedarktowerboard';
import { cardText, heroSheet, swappedVirtue } from '@/features/player-board/cardText';
import { takesSkulls } from '@/lib/monuments';
import {
  ADVERSARY_ROSTER,
  BOARD_LOCATIONS,
  FOE_CARDS,
  GUILD_BY_ID,
  HERO_BY_ID,
  GUILDS,
  type AdvantageType,
} from '@/lib/udtData';
import {
  activeHero,
  effectsOf,
  loseCard,
  withListRemoved,
  withResource,
  type GameSession,
  type PlayerBoard,
} from '@/session';

/** The most in one heroic action. */
export const MOST = 10;

export interface Grant {
  count: number;
  type: AdvantageType;
  /** The card, virtue or token it comes from. */
  name: string;
  /** What it depends on, in the card's own words. */
  when?: string;
}
export interface Offer {
  name: string;
  text: string;
  /** How many it gives. */
  gives: number;
  /** It replaces everything else. */
  instead?: true;
  /** What the table can pay for it. Without one, it's the player's to see to. */
  pay?: 'spirit' | 'blessings' | { heroId: string; list: CardList; card: string };
  /** How often in one battle. A card or token that's paid runs out by itself. */
  times: number;
}
type CardList = 'gear' | 'treasures' | 'questItems' | 'companions' | 'potions';
export interface Tally {
  /** What can be spent, after every limit. */
  total: number;
  /** The most the limits allow. */
  cap: number;
  counts: Grant[];
  /** Cards to spend, and what the table can't see. */
  offers: Offer[];
  /** What the hero has that is no use here. */
  idle: Grant[];
  /** Whatever changes the total or how it's spent. */
  limits: string[];
  /** What only the app can tell. */
  notes: string[];
}
export interface Rival {
  /** Its roster id. */
  id: string;
  name: string;
  level: number;
  traits: readonly AdvantageType[];
  location: string;
  /** The companion said what its traits are now. */
  told?: true;
}

const CARDS = new Map(FOE_CARDS.map((c) => [c.id, c]));
const PLACES = new Map(BOARD_LOCATIONS.map((l) => [l.name, l]));

/** One "+2 Wild Advantages in forests". `asks` is what the sentence wants first. */
interface Said {
  count: number;
  type: AdvantageType;
  when: string;
  asks: boolean;
  sentence: string;
}
export function advantagesIn(text = ''): Said[] {
  const sentences = text.split(/(?<=[.)])\s+(?=[A-Z+(])/);
  return sentences.flatMap((s, i) => {
    // It changes what the token gives (`sourcesOf`), and gives nothing itself.
    if (s.startsWith('Battlements ')) return [];
    const found = [
      ...s.matchAll(/\+(\d+) (Melee|Magic|Stealth|Beast|Humanoid|Undead|Wild) Advantages?([^+]*)/g),
    ];
    if (!found.length) return [];
    const before = s.slice(0, found[0].index).trim();
    // "Spend 1 spirit to gain +1…", "If you double your move, gain…", "…when you use your Commanding virtue."
    const asks = /\b(spend|if you|lock)\b/i.test(before) || /when you use/i.test(s);
    const more = /^You (can do this|may not use)/.test(sentences[i + 1] ?? '')
      ? ` ${sentences[i + 1]}`
      : '';
    return found.map((m) => ({
      count: Number(m[1]),
      type: m[2] as AdvantageType,
      when: m[3].replace(/[.,]\s*$/, '').trim(),
      asks,
      sentence: s + more,
    }));
  });
}

/** The table as one hero stands on it. */
interface Stand {
  pb: PlayerBoard;
  session: GameSession;
  board: BoardState;
  at: string;
  kingdom?: string;
  /** What kinds of terrain a space is, after a wasteland or a guild has had its say. */
  terrainOf(l: string): string[];
  /** Their space and those beside it. */
  near: string[];
  virtues: number;
  rival?: Rival;
}
const TERRAIN: Record<string, string> = {
  hills: 'Hills',
  mountains: 'Mountains',
  deserts: 'Desert',
  forests: 'Forest',
  grasslands: 'Grasslands',
  lakes: 'Lake',
};
/** Whatever another terrain would give. */
const TERRAIN_WORDS =
  /^in (your champion terrain|hills|mountains|deserts|forests|grasslands|lakes)/;
const builtOn = (s: Stand, l: string) =>
  takesSkulls(s.board, l) && !s.board.tokens[l]?.data?.destroyed;
const inTerrain = (s: Stand, words: string) =>
  words.split(' and ').some((w) => s.terrainOf(s.at).includes(TERRAIN[w])) ? 1 : 0;
const seatIn = (s: Stand) =>
  GUILDS.find(({ id }) => s.session.guilds?.seats[id].kingdom === s.kingdom)?.id;
const yes = (b: unknown) => (b ? 1 : 0);
const never = () => 0;

/** How many times each condition holds. */
const CONDITIONS: [RegExp, (s: Stand, m: RegExpMatchArray, held: boolean) => number][] = [
  [/^$/, () => 1],
  [/^when you Battle$/, () => 1],
  [
    /^in ((?:hills|mountains|deserts|forests|grasslands|lakes)(?: and \w+)?)$/,
    (s, m) => inTerrain(s, m[1]),
  ],
  [
    /^in your champion terrain$/,
    (s) => inTerrain(s, /in (\w+)/.exec(heroSheet('', s.pb.homeKingdom).kingdom.ability)![1]),
  ],
  [/^when you Battle in a wasteland$/, (s) => yes(markersAt(s.board, s.at).includes('wasteland'))],
  [
    // Rivers are what parts the kingdoms.
    /^when you Battle on or adjacent to a river or lake space$/,
    (s) =>
      yes(
        PLACES.get(s.at)?.borders.some((b) => b !== 'tower' && b !== 'map-edge') ||
          s.near.some((l) => s.terrainOf(l).includes('Lake')),
      ),
  ],
  [
    /^for each building with (no )?skulls on or adjacent to your space$/,
    (s, m) => s.near.filter((l) => builtOn(s, l) && skullsAt(s.board, l) > 0 === !m[1]).length,
  ],
  [/^on spaces with buildings$/, (s) => yes(builtOn(s, s.at))],
  [/^on spaces without buildings$/, (s) => yes(!builtOn(s, s.at))],
  [
    /^if you are on or adjacent to a Bazaar$/,
    (s) =>
      yes(
        s.near.some(
          (l) => PLACES.get(l)?.building === 'Bazaar' && builtOn(s, l) && !monumentAt(s.board, l),
        ),
      ),
  ],
  [/^for each corruption you have$/, (s) => s.pb.corruptions.length],
  [/^if you have any corruptions$/, (s) => yes(s.pb.corruptions.length)],
  [/^for each virtue you have after your first three$/, (s) => Math.max(0, s.virtues - 3)],
  [/^for each other treasure you have$/, (s, _, held) => s.pb.treasures.length - (held ? 1 : 0)],
  [/^outside your home kingdom$/, (s) => yes(s.kingdom !== s.pb.homeKingdom)],
  [
    /^in kingdoms with a completed monument$/,
    (s) => yes(BOARD_LOCATIONS.some((l) => l.kingdom === s.kingdom && monumentAt(s.board, l.name))),
  ],
  [
    /^in the kingdom with the (.+)$/,
    (s, m) => {
      const id = seatIn(s);
      return yes(id && GUILD_BY_ID[id].name === m[1]);
    },
  ],
  [
    /^if the guild in your current kingdom is rank 2 or higher$/,
    (s) => {
      const id = seatIn(s);
      return yes(id && s.session.guilds!.seats[id].rank >= 2);
    },
  ],
  [/^against level (\d) foes$/, (s, m) => yes(s.rival?.level === Number(m[1]))],
  [/^vs\. the adversary$/, (s) => yes(s.rival?.level === 5)],
  [
    /^vs\. your quarry$/,
    (s) => yes(s.rival && markersAt(s.board, s.rival.location).includes('quarry')),
  ],
  // Nothing to do with a battle.
  [
    /^(when you Quest|when completing a monthly quest|in dungeons|in a dungeon|against caravans)$/,
    never,
  ],
];
const rule = (when: string) => {
  for (const [words, holds] of CONDITIONS) {
    const m = when.match(words);
    if (m) return (s: Stand, held = true) => holds(s, m, held);
  }
  return undefined;
};
export const knowsCondition = (when: string): boolean => rule(when) !== undefined;

const KINDS = {
  gear: 'gear',
  treasures: 'item',
  questItems: 'item',
  companions: 'other',
  potions: 'potion',
} as const;
interface Source {
  name: string;
  text?: string;
  kind: 'virtue' | 'champion' | 'gear' | 'item' | 'potion' | 'other';
  /** In the market, and not the hero's. */
  market?: true;
  /** Where the card is, if it can be spent. */
  held?: { heroId: string; list: CardList; card: string };
}
function sourcesOf({ pb, session, board, at }: Stand, guild: string): Source[] {
  const sheet = heroSheet(pb.heroId, pb.homeKingdom);
  const virtue = (v?: { name: string; ability: string }): Source[] =>
    v ? [{ name: v.name, text: v.ability, kind: 'virtue' }] : [];
  const cards = (list: CardList) =>
    (pb[list] ?? []).map((name): Source => ({
      name,
      text: cardText(list, name),
      kind: KINDS[list],
      held: { heroId: pb.heroId, list, card: name },
    }));
  const virtues = [
    ...sheet.printed.flatMap(virtue),
    ...pb.virtues.hero.flatMap((t, i) =>
      t.active && !t.gone ? virtue(swappedVirtue(t) ?? sheet.tiles[i]) : [],
    ),
  ];
  const { kingdom } = pb.virtues;
  const said = virtues.map((v) => v.text).join(' ');
  return [
    ...virtues,
    ...(kingdom.active && !kingdom.gone
      ? [{ name: sheet.kingdom.name, text: sheet.kingdom.ability, kind: 'champion' } as const]
      : []),
    ...cards('gear'),
    ...cards('treasures'),
    ...cards('questItems'),
    ...cards('companions'),
    ...cards('potions'),
    // The Ewer of the Silent Child: anybody's, if they agree.
    ...(pb.treasures.some((t) =>
      /spend potions that belong to other/.test(cardText('treasures', t) ?? ''),
    )
      ? session.playerBoards
          .filter((o) => o.heroId !== pb.heroId)
          .flatMap((o) =>
            o.potions.map((name): Source => ({
              name: `${name}, ${HERO_BY_ID[o.heroId]?.name ?? 'another hero'}’s`,
              text: cardText('potions', name),
              kind: 'potion',
              held: { heroId: o.heroId, list: 'potions', card: name },
            })),
          )
      : []),
    ...(/gain all advantages in the treasure market/.test(said)
      ? session.decks.treasures.market
          .map((name): Source => ({
            name: `${name}, in the market`,
            text: cardText('treasures', name),
            kind: 'virtue',
            market: true,
          }))
          // Theirs to use, not to spend.
          .filter((c) => advantagesIn(c.text).some((a) => !a.asks))
      : []),
    ...(markersAt(board, at).includes('battlement')
      ? [
          {
            name: 'Battlement',
            text: `+${/Battlements give you \+2/.test(said) ? 2 : 1} Wild Advantage`,
            kind: 'other',
          } as const,
        ]
      : []),
    ...(pb.blessings
      ? [
          {
            name: pb.blessings === 1 ? 'Blessing' : `${pb.blessings} blessings`,
            text: `Spend ${pb.blessings === 1 ? 'it' : 'each'} to gain +1 Wild Advantage.`,
            kind: 'other',
          } as const,
        ]
      : []),
    ...(guild ? [{ name: 'The guild here', text: guild, kind: 'other' } as const] : []),
  ];
}

/** What a hero has against a foe, standing at `at`. Without a foe, what would count against any it suits. */
export function advantagesOf(
  session: GameSession,
  board: BoardState,
  pb: PlayerBoard,
  at: string,
  rival?: Rival,
): Tally {
  const place = PLACES.get(at);
  const seat = GUILDS.find(({ id }) => session.guilds?.seats[id].kingdom === place?.kingdom);
  const guild = seat
    ? (effectsOf(seat.id, session.guilds!.seats[seat.id])[
        session.guilds!.seats[seat.id].rank - 1
      ] ?? '')
    : '';
  const terrainOf = (l: string) => {
    const p = PLACES.get(l);
    if (!p || markersAt(board, l).includes('wasteland')) return [];
    // The guild speaks for its own kingdom alone.
    const says = p.kingdom === place?.kingdom ? guild : '';
    if (/no terrain type/.test(says)) return [];
    return /all terrain types/.test(says) ? Object.values(TERRAIN) : [p.terrain];
  };
  const s: Stand = {
    pb,
    session,
    board,
    at,
    kingdom: place?.kingdom,
    terrainOf,
    near: [at, ...neighborsOf(at)],
    virtues:
      heroSheet(pb.heroId, pb.homeKingdom).printed.length +
      [...pb.virtues.hero, pb.virtues.kingdom].filter((t) => t.active && !t.gone).length,
    rival,
  };
  const woes = pb.corruptions.map((name) => ({ name, text: cardText('corruptions', name) ?? '' }));
  const woe = (words: RegExp) => woes.find((w) => words.test(w.text));

  const counts: Grant[] = [];
  const idle: Grant[] = [];
  const offers: Offer[] = [];
  const limits: string[] = [];
  const notes: string[] = [];
  const noVirtues = woe(/do not gain Advantages from your virtues/);
  const noSpending = woe(/^You cannot spend items/);
  const sources = sourcesOf(s, guild);
  const doubled = sources.some((c) => /spend a potion, double the number/.test(c.text ?? ''));
  const said = new Map<Offer, string>();
  for (const c of sources)
    for (const a of advantagesIn(c.text)) {
      const suits = !rival || a.type === 'Wild' || rival.traits.includes(a.type);
      const muted =
        c.kind === 'virtue' || c.kind === 'champion'
          ? (noVirtues?.name ??
            (c.kind === 'champion' && /champion virtue has no effect/.test(guild)
              ? 'the guild here'
              : undefined))
          : undefined;
      if (a.asks) {
        // One sentence can give two kinds.
        const known = offers.find((o) => said.get(o) === c.name + a.sentence);
        const dungeon = /in a dungeon/.test(a.when);
        const spirit = /Spend 1 spirit/.test(a.sentence);
        const item =
          c.kind === 'potion' ||
          (c.kind === 'item' && !spirit) ||
          /Spend 1 treasure/.test(a.sentence);
        const broke =
          (/Spend 1 treasure/.test(a.sentence) && !pb.treasures.length) ||
          (spirit && !pb.spirit) ||
          (/cannot spend potions/.test(guild) && c.kind === 'potion');
        if (!suits || broke || muted || dungeon || (noSpending && item)) continue;
        const gives =
          a.count *
          (c.kind === 'potion' && doubled ? 2 : 1) *
          (/^for each virtue you have \(/.test(a.when) ? s.virtues : 1);
        if (known) {
          // The same card twice is one offer; another kind from it adds up.
          if (!c.held) known.gives += gives;
          continue;
        }
        const itself = /^Spend (to|this|when)\b/.test(a.sentence);
        const pay = spirit
          ? ('spirit' as const)
          : c.kind === 'other' && /^Spend (it|each)\b/.test(a.sentence)
            ? ('blessings' as const)
            : itself
              ? c.held
              : undefined;
        const offer: Offer = {
          name: c.name,
          text:
            c.kind === 'potion' && doubled
              ? `Spend to gain +${a.count * 2} ${a.type} Advantages, doubled by your virtue.`
              : a.sentence,
          gives,
          times:
            pay === 'blessings' || (pay && pay !== 'spirit') || /per skull/.test(a.when)
              ? Infinity
              : Number(/(\d) times per/.exec(a.sentence)?.[1] ?? 1),
          ...(pay && { pay }),
          ...(/not use other/.test(a.sentence) && { instead: true }),
        };
        offers.push(offer);
        said.set(offer, c.name + a.sentence);
        continue;
      }
      const times = rule(a.when)?.(s, !c.market) ?? 0;
      const twice = c.kind === 'gear' && /Double all values on your gear/.test(guild) ? 2 : 1;
      const grant: Grant = {
        count: a.count * twice * Math.max(1, times),
        type: a.type,
        name: c.name,
        ...(a.when && a.when !== 'when you Battle' && { when: a.when }),
      };
      if (muted) idle.push({ ...grant, when: `stopped by ${muted}` });
      else if (!times || !suits) idle.push(suits ? grant : { ...grant, when: undefined });
      else counts.push(grant);
    }

  const banner = heroSheet(pb.heroId, pb.homeKingdom).bannerAction ?? '';
  if (
    /Change your space to any terrain/.test(banner) &&
    terrainOf(at).length === 1 &&
    !woe(/cannot take a Banner action/) &&
    idle.some((g) => TERRAIN_WORDS.test(g.when ?? ''))
  )
    offers.push({ name: 'Banner action', text: banner, gives: 0, times: 1 });
  if (/more than 1 potion per turn/.test(guild) && sources.some((c) => c.kind === 'potion'))
    notes.push('The guild here lets you spend only 1 potion a turn.');

  let total = counts.reduce((n, g) => n + g.count, 0);
  const fear = woe(/gain 1 less Advantage for each skull/);
  const skulls = s.near.reduce((n, l) => n + skullsAt(board, l), 0);
  if (fear && skulls) {
    limits.push(`${fear.name}: ${skulls} fewer, for the skulls here and next door.`);
    total = Math.max(0, total - skulls);
  }
  const curse = woe(/cannot spend more than (\d+) Advantages per turn/);
  const cap = curse ? Number(/(\d+)/.exec(curse.text)![1]) : MOST;
  // Without a foe the kinds don't add up to anything, so there's only the limit itself to tell.
  if (curse && (!rival || total < cap))
    limits.push(`${curse.name}: you can spend only ${cap} a turn.`);
  else if (rival && total >= cap) {
    const most = `${cap} ${curse ? 'a turn' : 'in one action'}`;
    limits.push(
      `${curse ? `${curse.name}: ` : ''}${
        total > cap ? `${total}, but you can spend only ${most}.` : `no more than ${most}.`
      }`.replace(/^n/, 'N'),
    );
    // Another card would be wasted.
    offers.length = 0;
  }
  total = Math.min(total, cap);
  const one = woe(/more than one Advantage per battle card/);
  if (one) limits.push(`${one.name}: no more than one on each battle card.`);
  const adversary = session.config.adversary;
  if (rival) {
    const unfit = woes.find(
      (w) => /cannot Battle level (\d)/.exec(w.text)?.[1] === String(rival.level),
    );
    const picky = woe(/Battle only the highest level foe/);
    const highest = Math.max(
      ...Object.values(board.tokens).map((t) =>
        t.typeId === 'foe' && t.location ? (CARDS.get(t.art ?? '')?.level ?? 0) : 0,
      ),
    );
    const no = unfit
      ? `${unfit.name}: you can’t battle level ${rival.level} foes.`
      : picky && rival.level < highest
        ? `${picky.name}: there’s a level ${highest} foe on the board.`
        : '';
    if (no) {
      limits.length = offers.length = total = 0;
      limits.push(no);
    }
    if (adversary === 'gravemaw' && rival.level < 5 && !rival.told)
      notes.push('Gravemaw can change a foe’s traits. If the app shows others, go by those.');
  }
  if (adversary === 'utuk-ku')
    notes.push('Utuk’Ku can lower how many you may spend. The app keeps count.');
  return {
    total,
    cap,
    counts,
    offers: offers.filter((o) => !o.instead || o.gives > total),
    idle,
    limits,
    notes,
  };
}

/** The spaces a hero could battle a foe on, their own first. */
function reachOf(board: BoardState, pb: PlayerBoard, at: string): string[] {
  const sheet = heroSheet(pb.heroId, pb.homeKingdom);
  const reaches = (text = '') => /can Battle a foe on an adjacent space/.test(text);
  const far =
    pb.treasures.some((t) => reaches(cardText('treasures', t))) ||
    (markersAt(board, at).includes('battlement') &&
      pb.virtues.hero.some(
        (t, i) => t.active && !t.gone && reaches((swappedVirtue(t) ?? sheet.tiles[i])?.ability),
      ));
  return far ? [at, ...neighborsOf(at)] : [at];
}

/** The foes a hero could battle from their space, one of each kind. */
export function rivalsOf(board: BoardState, pb: PlayerBoard, at: string): Rival[] {
  const sheet = heroSheet(pb.heroId, pb.homeKingdom);
  const spaces = reachOf(board, pb, at);
  const hunts = sheet.printed.some((v) => /your quarry/.test(v.ability));
  const seen = new Map<string, Rival>();
  for (const l of spaces)
    for (const t of Object.values(board.tokens)) {
      if (t.location !== l || (t.typeId !== 'foe' && t.typeId !== 'adversary')) continue;
      const r = rivalFrom(t.art ?? '', l);
      if (!r) continue;
      if (!seen.has(r.id)) seen.set(r.id, r);
      // Worth more than its like here, to the one hero who hunts it.
      else if (l !== at && hunts && markersAt(board, l).includes('quarry'))
        seen.set(`${r.id}, the quarry`, { ...r, name: `${r.name}, your quarry` });
    }
  return [...seen.values()].sort((a, b) => b.level - a.level);
}
export function rivalFrom(id: string, location: string): Rival | undefined {
  const card = CARDS.get(id);
  return (
    card && {
      id,
      name: ADVERSARY_ROSTER.find((a) => a.id === id)?.name ?? card.name,
      level: card.level,
      traits: card.traits,
      location,
    }
  );
}

/** The battle the companion has on. */
export interface Fight {
  id: string;
  /** Its roster id. */
  foe: string;
  traits: AdvantageType[];
  /** Once it's settled who fights. */
  hero?: string;
  /** What the companion says can still be spent; null until it knows. */
  left: number | null;
  /** Whether another card would still add to it. */
  more: boolean;
  /** Nothing is spent yet. */
  fresh: boolean;
}
/** The foes a hero could battle, with the traits the companion gives the one in its battle. */
export const rivalsNow = (board: BoardState, pb: PlayerBoard, at: string, fight?: Fight | null) =>
  rivalsOf(board, pb, at).map((r): Rival =>
    r.id === fight?.foe ? { ...r, traits: fight.traits, told: true } : r,
  );

/** Who fights the companion's battle, and with how many advantages: null while they aren't at the foe. */
export function fighting(session: GameSession, board: BoardState, fight: Fight) {
  const has = (pb: PlayerBoard) => {
    const at = board.tokens[pb.heroId]?.location;
    if (!at) return null;
    const tallies = rivalsNow(board, pb, at, fight)
      .filter((r) => r.id === fight.foe)
      .map((r) => advantagesOf(session, board, pb, at, r));
    return tallies.sort((a, b) => b.total - a.total)[0] ?? null;
  };
  const boards = session.playerBoards;
  const near = boards.filter(has);
  const turn = boards.find((pb) => pb.heroId === activeHero(session));
  const pb =
    boards.find((b) => b.heroId === fight.hero) ??
    (turn && !near.includes(turn) && near.length === 1 ? near[0] : turn);
  if (!pb) return null;
  const tally = has(pb);
  const at = board.tokens[pb.heroId]?.location;
  const reach = at ? reachOf(board, pb, at) : [];
  return {
    hero: pb.heroId,
    heroes: boards.map((b) => [b.heroId, HERO_BY_ID[b.heroId]?.name ?? b.heroId]),
    count: tally?.total ?? null,
    cap: tally?.cap ?? MOST,
    /** The foe is one of these. */
    foes: Object.entries(board.tokens)
      .filter(([, t]) => t.typeId === 'foe' && t.art === fight.foe && reach.includes(t.location))
      .map(([id]) => id),
  };
}

/** The game once a hero has paid for an offer, as far as the table can. */
export function paid(session: GameSession, heroId: string, { pay }: Offer): GameSession {
  if (!pay) return session;
  const change = (id: string, fn: (pb: PlayerBoard) => PlayerBoard) => ({
    ...session,
    playerBoards: session.playerBoards.map((pb) => (pb.heroId === id ? fn(pb) : pb)),
  });
  if (typeof pay === 'string') return change(heroId, (pb) => withResource(pb, pay, -1));
  const { list, card } = pay;
  const i = session.playerBoards.find((pb) => pb.heroId === pay.heroId)?.[list].indexOf(card) ?? -1;
  if (i < 0) return session;
  return list === 'potions' || list === 'treasures'
    ? loseCard(session, list, pay.heroId, i)
    : change(pay.heroId, (pb) => withListRemoved(pb, list, i));
}
