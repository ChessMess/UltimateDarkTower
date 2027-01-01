/** What the table shows, worked out once from the store. */
import { log } from '@/log';
import { useMemo } from 'react';
import { adversaryOf, buildingAt, foesOf, monumentAt, skullsAt } from 'ultimatedarktowerboard';
import { glyphsFacing } from '@/lib/glyphs';
import { useBoardState, useSession, useSkullSupply, useTowerState } from '@/lib/hooks';
import {
  activeReminders,
  MONTHS,
  pendingOf,
  SKULL_KINDS,
  turnsInMonth,
  type Kingdom,
  type SkullKind,
} from '@/session';
import { skullLimit, skullsOf } from '@/sources/ManualBoardSource';
import { buildingLocations, KINGDOMS, statusForLevel } from '@/features/board/boardData';
import { FOE_BY_ID, MONUMENT_CARDS_BY_ID } from '@/lib/udtData';
import { companionLink, useGameStore } from '@/state/gameStore';

/** A skull the companion app ignored would lie in the tower without having ended a turn. */
export const isWaiting = (s = useGameStore.getState()) =>
  companionLink !== null && !(s.companionStatus === 'connected' && s.dropsAllowed);

/** Says in the log that a skull was held back. */
export const skullRefused = () =>
  log('ignored', 'skull', { why: 'the companion app takes none now' });

/** Put a skull on a building: one of the fallen ones waiting for a place, or else one from the supply. */
export function putSkull(at: string, kind?: SkullKind) {
  const s = useGameStore.getState();
  if (kind) s.placeSkulls({ [at]: 1 }, kind);
  else s.addSkull(at);
}

export function useFacts() {
  const session = useSession();
  const board = useBoardState();
  const { drumPositions, brokenSeals, skullDropCount } = useTowerState();
  const supply = useSkullSupply();
  const waiting = useGameStore(isWaiting);
  const ended = useGameStore((s) => s.ended);
  const facts = useMemo(() => {
    const foes = board ? foesOf(board) : [];
    return {
      glyphs: Object.fromEntries(
        KINGDOMS.map((k) => [k, glyphsFacing(k, drumPositions, brokenSeals)]),
      ) as Record<Kingdom, string[]>,
      buildings: buildingLocations(board).map((l) => ({
        name: l.name,
        kingdom: l.kingdom as Kingdom,
        // A Monument takes the place of the building it stands on.
        type:
          MONUMENT_CARDS_BY_ID[monumentAt(board!, l.name) ?? '']?.name ?? l.building ?? 'monument',
        skulls: skullsAt(board!, l.name),
        kinds: SKULL_KINDS.filter((k) => skullsOf(board!, l.name, k) > 0),
        limit: skullLimit(board!, l.name),
        destroyed: buildingAt(board!, l.name).destroyed,
      })),
      foes,
      adversary: board ? adversaryOf(board) : null,
      pending: board
        ? SKULL_KINDS.map((kind) => ({ kind, n: pendingOf(board, kind) })).filter((p) => p.n > 0)
        : [],
      threats: ([2, 3, 4] as const).map((level) => {
        const id = session.config.foes[`level${level}`];
        return {
          level,
          id,
          name: id ? (FOE_BY_ID[id]?.name ?? id) : `Level ${level}`,
          status: board ? statusForLevel(board, level) : 'ready',
          foes: foes.filter((x) => FOE_BY_ID[x.art ?? '']?.level === level),
        };
      }),
      ended,
      reminders: ended ? [] : activeReminders(session, board),
      where: (hero: string) => board?.tokens[hero]?.location,
    };
  }, [ended, board, session, drumPositions, brokenSeals]);
  return {
    ...facts,
    session,
    board,
    brokenSeals,
    drumPositions,
    skullDropCount,
    left: supply.left,
    waiting,
    month: session.progress.month,
    turn: session.progress.turn,
    turns: turnsInMonth(session.config.playerCount),
    months: MONTHS,
  };
}
export type Facts = ReturnType<typeof useFacts>;
