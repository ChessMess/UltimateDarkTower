/**
 * Month/turn cadence + non-enforced loss reminders (PRD-04 FR-04.9).
 *
 * UTDD is not a rules engine — it tracks where you are in the 6-month base game and
 * *reminds* you of the loss conditions, but never enforces them. All functions here are
 * pure transforms over `GameProgress` / `GameSession`.
 */
import { buildingAt, type BoardState } from 'ultimatedarktowerboard';
import { BOARD_LOCATIONS, GAME_RULES, HERO_BY_ID, KINGDOMS, TURNS_PER_MONTH } from '@/lib/udtData';
import { corruptionLoss } from './playerBoard';
import type { GameProgress, GameSession } from './types';

/** The base game runs six months. */
export const MONTHS = GAME_RULES.months;

/**
 * Turns in a month by player count (verified: rules.md) — 1p→6, 2p→7, 3p→8, 4p→9.
 * (Gritty difficulty shortens this in the real game; MVP uses the standard count and
 * leaves the player free to advance/retreat the turn manually.)
 */
export function turnsInMonth(playerCount: number): number {
  return TURNS_PER_MONTH[Math.min(4, Math.max(1, playerCount)) as 1 | 2 | 3 | 4];
}

/** True once the timeline is at the very last turn of month 6 (nothing further to advance). */
export function isFinalTurn(progress: GameProgress, playerCount: number): boolean {
  return progress.month >= MONTHS && progress.turn >= turnsInMonth(playerCount);
}

/**
 * Advance one turn, rolling into the next month after the month's last turn. Stops at the
 * final turn of month 6 (returns the same progress) — the game is over there.
 */
export function nextTurn(progress: GameProgress, playerCount: number): GameProgress {
  const last = turnsInMonth(playerCount);
  if (progress.turn < last) return { ...progress, turn: progress.turn + 1 };
  if (progress.month < MONTHS) return { ...progress, month: progress.month + 1, turn: 1 };
  return progress; // already at month 6, last turn
}

/** Step back one turn, rolling into the previous month's last turn. Stops at month 1, turn 1. */
export function previousTurn(progress: GameProgress, playerCount: number): GameProgress {
  if (progress.turn > 1) return { ...progress, turn: progress.turn - 1 };
  if (progress.month > 1) {
    return { ...progress, month: progress.month - 1, turn: turnsInMonth(playerCount) };
  }
  return progress; // already at the very first turn
}

/** Jump to a specific month (1..6), resetting to its first turn. */
export function setMonth(progress: GameProgress, month: number): GameProgress {
  const clamped = Math.min(MONTHS, Math.max(1, Math.round(month)));
  return { ...progress, month: clamped, turn: 1 };
}

/** The heroes as they sit around the board, clockwise from the north. */
const seating = (session: GameSession): string[] =>
  [...session.playerBoards]
    .sort((a, b) => KINGDOMS.indexOf(a.homeKingdom) - KINGDOMS.indexOf(b.homeKingdom))
    .map((pb) => pb.heroId);

/** Whose turn it is. The rules don't say who starts, so it's taken to be the first clockwise from the north. */
export function activeHero(session: GameSession, step = 0): string | undefined {
  const seats = seating(session);
  const now = Math.max(0, seats.indexOf(session.progress.activeHeroId ?? ''));
  return seats[(((now + step) % seats.length) + seats.length) % seats.length];
}

/** The game moved to another turn: so does the hero whose turn it is, as months don't change the order. */
export function passTurn(session: GameSession, to: GameProgress): GameProgress {
  const { month, turn } = session.progress;
  // How long the month was isn't known, so into another one is one turn.
  const step = to.month === month ? to.turn - turn : Math.sign(to.month - month);
  return { ...to, activeHeroId: activeHero(session, step) };
}

/** A non-enforced loss reminder surfaced to the player. */
export interface Reminder {
  id: string;
  text: string;
  /** 'danger' = a loss is imminent/possible now; 'info' = a standing condition to watch. */
  tone: 'danger' | 'info';
}

/** The id of the reminder that a building fell. Forgotten when it's rebuilt, so that it can show again. */
export const fallenId = (location: string): string => `fallen-${location}`;

/**
 * The active loss reminders for a session, minus any the player has dismissed
 * (`progress.dismissedReminders`). Data-driven: corruption per hero, a fallen building's corruption for its
 * home hero (`board` is the live board, which the session only copies when it saves), and the final month.
 * Running out of skulls shows beside Drop skull instead (`TowerPanel`), as it can pass again.
 */
export function activeReminders(session: GameSession, board?: BoardState | null): Reminder[] {
  const dismissed = new Set(session.progress.dismissedReminders ?? []);
  const reminders: Reminder[] = [];

  for (const pb of session.playerBoards) {
    const loss = corruptionLoss(pb.heroId);
    const name = HERO_BY_ID[pb.heroId]?.name ?? pb.heroId;
    if (pb.corruptions.length >= loss) {
      reminders.push({
        id: `corruption-${pb.heroId}`,
        tone: 'danger',
        text: `${name} has ${loss} corruptions — that is a loss.`,
      });
    } else if (pb.corruptions.length === loss - 1) {
      reminders.push({
        id: `corruption-${pb.heroId}`,
        tone: 'danger',
        text: `${name} is at ${loss - 1} corruptions — a ${loss === 3 ? '3rd' : '4th'} ends the game.`,
      });
    }
  }

  for (const { name, kingdom } of board ? BOARD_LOCATIONS : []) {
    // No hero calls a dormant kingdom home, so nobody pays for its buildings.
    const pb = session.playerBoards.find((b) => b.homeKingdom === kingdom);
    if (!pb || !buildingAt(board!, name).destroyed) continue;
    reminders.push({
      id: fallenId(name),
      tone: 'danger',
      text: `${name} is destroyed — ${HERO_BY_ID[pb.heroId]?.name ?? pb.heroId} gains a corruption.`,
    });
  }

  if (session.progress.month >= MONTHS) {
    reminders.push({
      id: 'final-month',
      tone: 'info',
      text: 'Final month — lose if the main goal and adversary are not done by month-end.',
    });
  }

  return reminders.filter((r) => !dismissed.has(r.id));
}
