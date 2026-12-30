/** What just happened, in letters you can't miss, one thing at a time. */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { adversaryName, heroName, KINGDOMS } from '@/features/board/boardData';
import { useGameStore } from '@/state/gameStore';
import { statusStep } from './bits';
import { STOP_MS } from './camera';
import type { Facts } from './facts';
import { play } from './sound';

interface Omen {
  key: number;
  text: string;
  sub?: string;
  harm?: boolean;
  /** Where on the screen, so the words don't cover what they are about. */
  place?: 'high' | 'low';
  ms: number;
}
type Announce = (
  text: string,
  sub?: string,
  harm?: boolean,
  place?: Omen['place'],
  then?: () => void,
  /** For a tour: how many stops the words stay up for. */
  stops?: number,
) => void;

/** The words on screen now, and how to say something. */
export function useAnnouncer() {
  const [omens, setOmens] = useState<Omen[]>([]);
  const free = useRef(0);
  const announce = useCallback<Announce>((text, sub, harm, place, then, stops = 1) => {
    const omen = {
      key: performance.now() + Math.random(),
      text: text.replaceAll("'", '’'),
      sub,
      harm,
      place,
      ms: Math.max(3600, stops * STOP_MS + 1100),
    };
    // One at a time, each long enough to read, so two things in one turn both get said.
    const wait = Math.max(0, free.current - performance.now());
    free.current = performance.now() + wait + (stops > 1 ? omen.ms - 300 : 2600);
    window.setTimeout(() => {
      setOmens([omen]);
      then?.();
    }, wait);
    window.setTimeout(() => setOmens((o) => o.filter((x) => x !== omen)), wait + omen.ms);
  }, []);
  return [omens, announce] as const;
}

export function useOmens(
  f: Facts,
  announce: Announce,
  onSkulls: (sides: string[]) => void,
  look: (l?: string, far?: number, el?: number) => void,
  onSeals: (seals: Facts['brokenSeals']) => void,
  onDrums: () => void,
) {
  const meta = useGameStore((s) => s.boardState?.meta);
  // By kind: each list grows at its end.
  const sides: Record<string, string[]> = {
    plain: (meta?.skullsFrom as string[]) ?? [],
    doom: (meta?.doomFrom as string[]) ?? [],
    ...(meta?.powerFrom as Record<string, string[]>),
  };
  // A reset, or an earlier save of the same game, is also a fresh start.
  const opened = useGameStore((s) => s.gamesOpened);
  const now = {
    game: opened,
    month: f.month,
    fallen: f.buildings.filter((b) => b.destroyed).map((b) => b.name),
    seals: f.brokenSeals.map((s) => `${s.level} ${s.side}`),
    drums: f.drumPositions.join(),
    glyphs: KINGDOMS.flatMap((k) => f.glyphs[k].map((g) => `${g} costs the ${k} 1 spirit`)),
    pending: f.pending.reduce((n, p) => n + p.n, 0),
    sides,
    lord: f.adversary?.location,
    foes: f.threats.map((t) => statusStep(t.status)),
    corrupt: Object.fromEntries(
      f.session.playerBoards.map((pb) => [pb.heroId, pb.corruptions.length]),
    ),
    ready: !!f.board,
  };
  const ended = useGameStore((s) => s.ended);
  useEffect(() => {
    if (ended === 'won') announce('The heroes win', 'The tower is beaten.');
    else if (ended) announce('The tower wins', 'The four kingdoms fall.', true);
  }, [ended, announce]);
  // Most drops have an outcome you can see. A skull that comes to rest inside says so.
  const dropped = useRef({ game: now.game, n: f.skullDropCount });
  // Counts up only, so one that fell and was placed at once still shows.
  const collected = () => useGameStore.getState().boardState?.meta?.skullsCollected ?? 0;
  useEffect(() => {
    const { game, n } = dropped.current;
    const more = game === now.game && f.skullDropCount === n + 1;
    dropped.current = { game: now.game, n: f.skullDropCount };
    // Collected by hand, it may well be lying on the board.
    if (!more || useGameStore.getState().collectMode !== 'auto') return;
    const before = collected();
    const t = window.setTimeout(
      () => collected() === before && announce('The tower keeps it', undefined, false, 'high'),
      4200,
    );
    return () => clearTimeout(t);
    // Only a drop starts the wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.skullDropCount, now.game]);
  const was = useRef(now);
  const key = JSON.stringify(now);
  useEffect(() => {
    const old = was.current;
    was.current = now;
    if (!old.ready || old.game !== now.game) return;
    const cost = now.glyphs.filter((g) => !old.glyphs.includes(g));
    const costs = cost.length ? `${cost.join('. ')}.` : '';
    const broke = f.brokenSeals.filter((s) => !old.seals.includes(`${s.level} ${s.side}`));
    if (now.pending > old.pending) {
      const from = Object.entries(now.sides).flatMap(([kind, all]) =>
        all.slice(old.sides[kind]?.length ?? 0),
      );
      const n = now.pending - old.pending;
      announce(
        n > 1 ? `${n} skulls fall` : 'A skull falls',
        from.length ? `In the ${[...new Set(from)].join(' and the ')}.` : undefined,
        true,
        'high',
        () => {
          play('drop', 0.6);
          onSkulls(from);
        },
        new Set(from).size,
      );
    }
    if (broke.length)
      announce(
        broke.length > 1 ? `${broke.length} seals break` : 'A seal breaks',
        costs || `${broke.map((s) => `${s.level} ${s.side}`).join(', ')}. No glyph behind.`,
        !!costs,
        'low',
        () => {
          play('seal', 0.6);
          onSeals(broke);
        },
        broke.length,
      );
    if (now.drums !== old.drums)
      announce(
        'The tower turns',
        costs || (now.glyphs.length ? 'No new glyph shows.' : 'No glyph shows.'),
        !!costs,
        'low',
        onDrums,
      );
    for (const fell of now.fallen.filter((n) => !old.fallen.includes(n))) {
      // No hero calls a dormant kingdom home, so nobody pays for its buildings.
      const home = f.buildings.find((b) => b.name === fell)!.kingdom;
      const payer = f.session.playerBoards.find((pb) => pb.homeKingdom === home);
      const cost = payer && `${heroName(payer.heroId)} gains a corruption.`;
      announce(`${fell} has fallen`, cost, true, 'high', () => {
        play('fall', 0.5);
        look(fell, 1.1, 0.4);
      });
    }
    for (const [hero, n] of Object.entries(now.corrupt))
      if (n > (old.corrupt[hero] ?? 0))
        announce(
          `${heroName(hero)} is corrupted`,
          n > 2 ? 'A third corruption loses the game.' : undefined,
          true,
          undefined,
          () => play('worse', 0.5),
        );
    if (now.lord && !old.lord)
      announce(adversaryName(f.adversary!.id), `Is at ${now.lord}.`, true, 'high', () => {
        play('worse', 0.6);
        look(now.lord, 0.95, 0.3);
      });
    for (const [i, t] of f.threats.entries()) {
      if (now.foes[i] <= old.foes[i]) continue;
      announce(
        `${t.name} grow${t.name.endsWith('s') ? '' : 's'} ${t.status}`,
        undefined,
        true,
        undefined,
        () => play('worse', 0.5),
      );
    }
    if (now.month > old.month)
      announce(`Month ${now.month}`, undefined, false, undefined, () => play('month', 0.6));
    // Everything compared is in the key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

export function Omens({ omens }: { omens: Omen[] }) {
  return (
    <div className="omens" aria-live="assertive">
      {omens.map((o) => (
        <div
          key={o.key}
          style={{ '--ms': `${o.ms}ms`, '--letters': o.text.length } as CSSProperties}
          className={`omen${o.harm ? ' harm' : ''}${o.place ? ` ${o.place}` : ''}`}
        >
          <strong>{o.text}</strong>
          {o.sub && <em>{o.sub}</em>}
        </div>
      ))}
    </div>
  );
}
