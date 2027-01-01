/** Everything the table can do, as sentences to search: "dragons big", "warlord +3 warriors", "drop". */
import { buildingAt } from 'ultimatedarktowerboard';
import { ADVERSARY_ROSTER, FOES } from '@/lib/udtData';
import { buildingLocations, foeName, heroName, LOCATIONS } from '@/features/board/boardData';
import { MARKER_GROUPS } from '@/features/board/markers';
import {
  gainCard,
  MONTHS,
  pendingOf,
  SKULL_KINDS,
  skullName,
  takeTreasure,
  TREASURE_PRICE,
  withResource,
} from '@/session';
import { skullsOf } from '@/sources/ManualBoardSource';
import { isWaiting, putSkull, skullRefused } from './facts';
import { openMarket } from './Market';
import { Scene } from './scene';
import { companionLink, useGameStore } from '@/state/gameStore';

export interface Command {
  label: string;
  hint: string;
  run(): void;
  at?: string;
}

/** Built on opening: about 3,000 sentences, a few milliseconds. */
export function allCommands(): Command[] {
  const s = useGameStore.getState();
  const board = s.boardState;
  if (!board) return [];
  const { config, playerBoards } = s.session;
  const out: Command[] = [];
  if (companionLink)
    out.push({
      label: 'Drop a skull for a card or event',
      hint: 'your turn goes on',
      run: s.dropExtraSkull,
    });
  if (!isWaiting() && !s.battling)
    out.push({
      label: 'Drop a skull into the tower',
      hint: 'ends the turn',
      run: () => (isWaiting() ? skullRefused() : s.dropSkull()),
    });
  if (!companionLink) {
    out.push({ label: 'Next turn', hint: 'time', run: s.advanceTurn });
    out.push({ label: 'Previous turn', hint: 'time', run: s.retreatTurn });
    for (let m = 1; m <= MONTHS; m++)
      out.push({ label: `Go to month ${m}`, hint: 'time', run: () => s.goToMonth(m) });
  }
  const wares = s.session.decks.treasures.market;
  for (const pb of playerBoards) {
    const who = heroName(pb.heroId);
    for (const card of wares) {
      out.push({
        label: `${who} takes ${card}`,
        hint: 'free, from the market',
        run: () => s.updateCards((g) => takeTreasure(g, pb.heroId, card)),
      });
      if ((pb.spirit ?? 0) >= TREASURE_PRICE)
        out.push({
          label: `${who} buys ${card}`,
          hint: `${TREASURE_PRICE} spirit, from the market`,
          run: () => s.updateCards((g) => takeTreasure(g, pb.heroId, card, TREASURE_PRICE)),
        });
    }
    out.push({
      label: `${who} draws a potion`,
      hint: 'deck',
      run: () => s.updateCards((g) => gainCard(g, 'potions', pb.heroId)),
    });
    out.push({
      label: `${who} gains a corruption`,
      hint: 'deck',
      run: () => s.updateCards((g) => gainCard(g, 'corruptions', pb.heroId)),
    });
  }
  const { current } = Scene;
  out.push({ label: 'Open the market', hint: 'K', run: openMarket });
  if (current?.ready) {
    out.push({ label: 'Shake the skulls loose', hint: 'tower', run: () => current.shakeSkulls() });
    out.push({ label: 'Shake the tower', hint: 'tower', run: () => current.shakeTower() });
    out.push({
      label: 'Look straight down, as a map',
      hint: 'view',
      run: () => void current.fly(current.map(), 1.4),
    });
  }
  for (const pb of playerBoards)
    for (const key of ['warriors', 'spirit'] as const)
      for (const n of [1, 2, 3, 5, -1, -2, -3, -5])
        out.push({
          label: `${heroName(pb.heroId)} ${n > 0 ? '+' : '−'}${Math.abs(n)} ${key}`,
          hint: `${pb[key]} now`,
          run: () => s.updatePlayerBoard(pb.heroId, (b) => withResource(b, key, n)),
        });
  for (const l of buildingLocations(board).filter((l) => !buildingAt(board, l.name).destroyed)) {
    for (const k of SKULL_KINDS)
      if (pendingOf(board, k) > 0)
        out.push({
          label: `Put the fallen ${skullName(k)} on ${l.name}`,
          hint: 'to place',
          at: l.name,
          run: () => putSkull(l.name, k),
        });
    out.push({
      label: `Add a skull from the supply at ${l.name}`,
      hint: 'building',
      at: l.name,
      run: () => s.addSkull(l.name),
    });
    if (l.building)
      out.push({
        label: `Destroy the ${l.building} at ${l.name}`,
        hint: 'an event or quest',
        at: l.name,
        run: () => s.destroyBuilding(l.name),
      });
    for (const k of SKULL_KINDS)
      if (skullsOf(board, l.name, k) > 0)
        out.push({
          label: `Remove a ${skullName(k)} at ${l.name}`,
          hint: 'cleanse',
          at: l.name,
          run: () => s.removeSkull(l.name, 1, k),
        });
  }
  const inGame = Object.values(config.foes);
  const foes = [...FOES].sort(
    (a, b) => Number(inGame.includes(b.id)) - Number(inGame.includes(a.id)),
  );
  const movable = [
    ...new Map(
      Object.values(board.tokens)
        .filter((t) => t.typeId === 'foe')
        .map((t) => [`${t.art}|${t.location}`, t]),
    ).values(),
  ];
  for (const { name } of LOCATIONS) {
    for (const h of config.heroes)
      out.push({
        label: `Move ${heroName(h.heroId)} to ${name}`,
        hint: 'hero',
        at: name,
        run: () => s.placeHero(h.heroId, name),
      });
    for (const f of foes)
      out.push({
        label: `Place ${f.name} at ${name}`,
        hint: `level ${f.level}`,
        at: name,
        run: () => s.addFoe(f.id, name),
      });
    // Two of a kind on one space are the same to move.
    for (const t of movable)
      if (t.location !== name)
        out.push({
          label: `Move ${foeName(t.art ?? '')} from ${t.location} to ${name}`,
          hint: 'foe',
          at: name,
          run: () => s.moveToken(t.id, name),
        });
    for (const a of ADVERSARY_ROSTER)
      if (a.id === config.adversary)
        out.push({
          label: `Adversary ${a.name} to ${name}`,
          hint: 'adversary',
          at: name,
          run: () => s.setAdversary(a.id, name),
        });
    for (const g of MARKER_GROUPS)
      if (!g.only || config.expansions.includes(g.only))
        for (const m of g.markers)
          out.push({
            label: `Place ${m.name} at ${name}`,
            hint: g.label.toLowerCase(),
            at: name,
            run: () => s.setSpaceMarker(name, m.id, true),
          });
  }
  return out;
}

const plain = (t: string) => t.toLowerCase().replace(/[’']/g, '').replace(/−/g, '-');
/** Every word typed must start a word of the sentence. */
export function search(commands: Command[], query: string, max = 8): Command[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return commands.slice(0, max);
  const met = (text = '') => {
    const parts = plain(text).split(/\s+/);
    return words.filter((w) => parts.some((p) => p.startsWith(w))).length;
  };
  // Where it goes counts first: "dragons bone hills" puts one there, and doesn't move one away.
  return commands
    .filter((c) => met(c.label) === words.length)
    .sort((a, b) => met(b.at) - met(a.at))
    .slice(0, max);
}
