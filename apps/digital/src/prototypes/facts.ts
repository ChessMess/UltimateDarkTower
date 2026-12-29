/** PROTOTYPE. What every version shows, worked out once from the store. */
import { useMemo } from 'react';
import { buildingAt, foesOf, skullsAt, adversaryOf } from 'ultimatedarktowerboard';
import { glyphsFacing } from '@/lib/glyphs';
import { useBoardState, useSession, useSkullSupply, useTowerState } from '@/lib/hooks';
import {
  activeReminders,
  MONTHS,
  pendingOf,
  POWER_SKULLS,
  turnsInMonth,
  type Kingdom,
  type SkullKind,
} from '@/session';
import { skullLimit, skullsOf } from '@/sources/ManualBoardSource';
import { buildingLocations, KINGDOMS, statusForLevel } from '@/features/board/boardData';
import { FOE_BY_ID } from '@/lib/udtData';
import { companionLink, useGameStore } from '@/state/gameStore';

export const KINDS: SkullKind[] = ['plain', ...POWER_SKULLS, 'doom'];

/** A skull the companion app ignored would lie in the tower without having ended a turn. */
export const isWaiting = (s = useGameStore.getState()) =>
  companionLink !== null && !(s.companionStatus === 'connected' && s.dropsAllowed);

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
  const facts = useMemo(() => {
    const pieces = Object.values(board?.tokens ?? {});
    return {
      glyphs: Object.fromEntries(
        KINGDOMS.map((k) => [k, glyphsFacing(k, drumPositions, brokenSeals)]),
      ) as Record<Kingdom, string[]>,
      buildings: buildingLocations(board).map((l) => ({
        name: l.name,
        kingdom: l.kingdom as Kingdom,
        type: l.building ?? 'monument',
        skulls: skullsAt(board!, l.name),
        kinds: KINDS.filter((k) => skullsOf(board!, l.name, k) > 0),
        limit: skullLimit(board!, l.name),
        destroyed: buildingAt(board!, l.name).destroyed,
      })),
      foes: board ? foesOf(board) : [],
      adversary: board ? adversaryOf(board) : null,
      pending: board
        ? KINDS.map((kind) => ({ kind, n: pendingOf(board, kind) })).filter((p) => p.n > 0)
        : [],
      threats: ([2, 3, 4] as const).map((level) => {
        const id = session.config.foes[`level${level}`];
        return {
          level,
          id,
          name: id ? (FOE_BY_ID[id]?.name ?? id) : `Level ${level}`,
          status: board ? statusForLevel(board, level) : 'ready',
          count: pieces.filter((t) => t.typeId === 'foe' && FOE_BY_ID[t.art ?? '']?.level === level)
            .length,
        };
      }),
      reminders: activeReminders(session, board),
      where: (hero: string) => board?.tokens[hero]?.location,
    };
  }, [board, session, drumPositions, brokenSeals]);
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
