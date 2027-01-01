/** The log's lines in words, made from the ids they hold as they're shown. */
import { adversaryName, foeName, heroName } from '@/features/board/boardData';
import { markerName } from '@/features/board/markers';
import { MONUMENT_CARDS } from '@/lib/udtData';
import type { Entry } from '@/log';

const BY: Record<string, string> = {
  companion: 'The companion app: ',
  app: 'The official app: ',
  table: 'The table: ',
};
const DRUMS = ['top', 'middle', 'bottom'];
const SIDES = ['north', 'east', 'south', 'west'];
const DROPS: Record<string, string> = {
  turn: 'dropped a skull to end the turn',
  extra: 'dropped a skull for a card or event',
  doom: 'dropped a doom skull',
};
const FACTS: Record<string, string> = {
  skullsPending: 'skulls waiting to be placed',
  doomPending: 'doom skulls waiting to be placed',
  powerPending: 'power skulls waiting to be placed,',
  powerInGame: 'power skulls in the game,',
  supplyOffset: 'skulls taken out of the supply by hand, or put in',
  levelStatus: 'status of level',
  offerings: 'offerings on',
  cardsLeft: 'cards left in the deck of',
  gearGone: 'gear out of the game',
  omarWarriors: 'warriors on Omar’s card',
  questItems: 'quest items',
  virtue: 'virtue',
  charges: 'charges on',
  guilds: 'guild',
  n: 'skulls',
};

const monumentName = (id: string) => MONUMENT_CARDS.find((m) => m.id === id)?.name ?? id;
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const show = (v: unknown): string =>
  v === undefined || v === null ? 'none' : typeof v === 'object' ? JSON.stringify(v) : String(v);

function pieceName({ piece, art, at }: Record<string, unknown>): string {
  const id = String(art ?? piece);
  if (piece === 'hero') return heroName(id);
  if (piece === 'foe') return foeName(id);
  if (piece === 'adversary') return adversaryName(id);
  if (piece === 'monument') return monumentName(id);
  if (piece === 'building') return `the building at ${at}`;
  return piece === 'skull' ? 'skulls' : markerName(id);
}

function said(what: string, d: Record<string, unknown>): string {
  const key = String(d.key);
  switch (what) {
    case 'game opened':
      return `opened a game${d.seed ? `, seed ${d.seed}` : ''}`;
    case 'turn':
      return `month ${d.month}, turn ${d.turn} began`;
    case 'won':
    case 'lost':
      return `the game is ${what}`;
    case 'skull':
      return DROPS[String(d.drop)];
    case 'placed':
      return `${pieceName(d)} placed at ${d.at}`;
    case 'removed':
      return `${pieceName(d)} taken off ${d.at}`;
    case 'moved':
      return `${pieceName(d)} moved from ${d.from} to ${d.at}`;
    case 'hero joined':
      return `${heroName(String(d.hero))} joined, from the ${d.kingdom}`;
    case 'hero left':
      return `${heroName(String(d.hero))} left the game`;
    case 'seal opened':
    case 'seal closed':
      return `the ${d.level} ${d.side} ${what}`;
    case 'drum':
      return `the ${DRUMS[Number(d.drum)]} drum turned to the ${SIDES[Number(d.to)]}`;
    case 'cards': {
      const list = (v: unknown) => (v as unknown[]).map(show).join(', ');
      const parts = [
        (d.gained as unknown[]).length && `gained ${list(d.gained)}`,
        (d.lost as unknown[]).length && `lost ${list(d.lost)}`,
      ].filter(Boolean);
      return `${d.hero ? `${heroName(String(d.hero))}, ` : ''}${FACTS[key] ?? key}: ${parts.join('; ')}`;
    }
    case 'set': {
      if (key === 'destroyed') return `${pieceName(d)} was ${d.to ? 'destroyed' : 'restored'}`;
      if (key === 'activeHeroId') return d.to ? `${heroName(String(d.to))} is up` : 'nobody is up';
      const of = d.hero ? heroName(String(d.hero)) : d.piece ? `${pieceName(d)} at ${d.at}` : '';
      if (d.piece === 'skull' && key === 'n')
        return `skulls at ${d.at}: ${d.from ?? 0}, now ${d.to ?? 0}`;
      const name = d.in === 'offerings' || d.in === 'monuments' ? monumentName(key) : key;
      const fact = d.in ? `${FACTS[String(d.in)] ?? d.in} ${name}` : (FACTS[key] ?? key);
      const none = typeof (d.to ?? d.from) === 'number' ? 0 : undefined;
      return `${of ? `${of}, ` : ''}${fact}: ${show(d.from ?? none)}, now ${show(d.to ?? none)}`;
    }
    default:
      return what;
  }
}

export function logWords({ kind, what, data = {} }: Entry): string {
  if (kind === 'ignored')
    return `${what === 'skull' ? 'A skull wasn’t dropped' : `Ignored: ${what}`}, ${data.why}`;
  if (kind !== 'move' && kind !== 'event')
    return `${what} ${Object.keys(data).length ? JSON.stringify(data) : ''}`.trim();
  const by = BY[String(data.by)] ?? '';
  return by + (by ? said(what, data) : sentence(said(what, data)));
}

const played = ({ kind }: Entry) => kind === 'move' || kind === 'event';
const made = (by: string) => (e: Entry) => played(e) && (e.data?.by ?? 'player') === by;
/** What the log's page can show. */
export const SHOWS: Record<string, (e: Entry) => boolean> = {
  'The game': (e) => played(e) || e.kind === 'ignored',
  'By players': made('player'),
  'By the companion app': made('companion'),
  'By the official app': made('app'),
  'By the table': made('table'),
  Ignored: (e) => e.kind === 'ignored',
  Messages: (e) => e.kind === 'link',
  Errors: (e) => e.kind === 'error',
  Everything: (e) => e.kind !== 'save',
};

/** Whether a line has the text looked for, in any case and with either apostrophe. */
export const finds = (line: string, text: string) => {
  const plain = (s: string) => s.toLowerCase().replaceAll('’', "'");
  return plain(line).includes(plain(text.trim()));
};
