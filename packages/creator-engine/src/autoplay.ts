// autoplay.ts — drive a scenario to a terminal state by answering every input boundary with a safe
// default. Shared by the Creator's simulator (which steps it one boundary at a time so it can
// dispatch directives) and the MCP server's playtest tool (which runs it headless in one call), so
// the two can't disagree about what "plays through cleanly" means.
import { init, step } from './engine';
import type {
  ActionChoice,
  EngineState,
  Input,
  InputRequest,
  LogEntryDirective,
  UiPromptDirective,
  Status,
} from './engine/types';

// Guard against a scenario graph that loops without progressing. Real scenarios finish in
// well under ~100 input boundaries (≤6 months × a few turns × 2 boundaries/turn).
export const AUTO_RUN_CAP = 2000;

/** The seed the Creator's simulator plays with, and autoplay's default. */
export const SIM_SEED = 'creator-sim-seed';

export function isTerminal(status: string): boolean {
  return status === 'won' || status === 'lost' || status === 'ended';
}

// Build a safe, non-faulting default Input for an awaiting request. Defaults are verified against
// the engine's resume() handlers — every branch either advances or exits cleanly.
export function defaultInputFor(awaiting: InputRequest, state: EngineState): Input {
  switch (awaiting.id) {
    case 'action': {
      const opts = awaiting.options?.map((o) => o.id) ?? [];
      // legacy loop: 'pass' is the safe no-op; full-turn loop: 'endTurn' is (quest would fault
      // without a questId, and everything else burns a latch without progressing the walk).
      const value = (
        opts.includes('pass') ? 'pass' : opts.includes('endTurn') ? 'endTurn' : (opts[0] ?? 'pass')
      ) as ActionChoice;
      return { requestId: 'action', value, kind: 'decision' };
    }
    case 'skullCounter':
      return { requestId: 'skullCounter', value: 0, kind: 'observed' };
    case 'heroSelect': {
      // pick the first offered candidate — the pool is guaranteed non-empty at this boundary
      const heroId = awaiting.options?.[0]?.id ?? '';
      return { requestId: 'heroSelect', value: { heroId }, kind: 'decision' };
    }
    case 'target': {
      const adv = state.adversary;
      // the full turn refuses a battle with anyone who isn't on the hero's space
      const here = state.heroes[state.clock.activeHero]?.location;
      const full = state._setup?.fullTurn;
      if (adv?.spawned && !adv.defeated && (!full || adv.location === here)) {
        return { requestId: 'target', value: { adversary: true }, kind: 'decision' };
      }
      const foe = full
        ? state.foes.find((f) => f.location != null && f.location === here)
        : (state.foes.find((f) => f.location != null) ?? state.foes[0]);
      return { requestId: 'target', value: foe ? { foeId: foe.foeId } : {}, kind: 'decision' };
    }
    case 'advantageSpend':
      return { requestId: 'advantageSpend', value: { retreat: true }, kind: 'decision' };
    case 'trade': {
      // An empty trade faults (applyTrade dereferences unknown heroes); a self-trade is a no-op.
      const hero = state.clock.activeHero;
      return { requestId: 'trade', value: { from: hero, to: hero }, kind: 'decision' };
    }
    case 'moveTarget':
      return {
        requestId: 'moveTarget',
        value: { to: state.heroes[state.clock.activeHero]?.location ?? null },
        kind: 'decision',
      };
    case 'dungeonRoomAdvantage':
      return { requestId: 'dungeonRoomAdvantage', value: { improve: false }, kind: 'decision' };
    case 'dungeonMove':
      return { requestId: 'dungeonMove', value: { leave: true }, kind: 'decision' };
    case 'battleCard': {
      // Never improves or retreats: reveal the next card when nothing is face-up, otherwise resolve
      // it. Each input strictly advances revealed/resolved, so the battle ends after 2×level steps.
      const b = state.clock.battle;
      const pending = b && (b.revealedCount ?? 0) > (b.resolved ?? 0);
      return {
        requestId: 'battleCard',
        value: pending ? { resolve: true } : { reveal: true },
        kind: 'decision',
      };
    }
    case 'battleHeroTarget': {
      // pick the first other hero in turn order (a choice-scope hero.scope only prompts with ≥2 others)
      const active = state.clock.activeHero;
      const order = state.clock.turnOrder?.length
        ? state.clock.turnOrder
        : Object.keys(state.heroes);
      const heroId = order.find((h) => h !== active) ?? active;
      return { requestId: 'battleHeroTarget', value: { heroId }, kind: 'decision' };
    }
  }
}

export interface AutoplayOptions {
  seed?: string;
  playerCount?: 1 | 2 | 3 | 4;
  /** The adapters' resolver (createResolver()). Injected: the engine must not import adapters. */
  resolver?: unknown;
  cap?: number;
  /** How many trailing log.entry directives to keep in the result. */
  logTail?: number;
  /** How many ui.prompt directives to keep, from the start of play. */
  promptLimit?: number;
}

export interface AutoplayResult {
  /** A terminal engine status, `fault` (init or a step threw), or `capped` (hit the step cap). */
  outcome: Exclude<Status, 'running' | 'awaitingInput'> | 'fault' | 'capped';
  reason: string | null;
  steps: number;
  month: number;
  turn: number;
  fault?: string;
  log: LogEntryDirective[];
  /**
   * What the player was shown, in order: the first `promptLimit` ui.prompt directives (banners,
   * reveals, and the choices the default inputs answered). Kept from the start, not the end,
   * because authored intro text comes first and later turns repeat.
   */
  prompts: UiPromptDirective[];
  /** Total ui.prompt directives emitted; more than prompts.length means the list was cut. */
  promptCount: number;
}

export function autoplay(doc: unknown, opts: AutoplayOptions = {}): AutoplayResult {
  const cap = opts.cap ?? AUTO_RUN_CAP;
  const logTail = opts.logTail ?? 20;
  const promptLimit = opts.promptLimit ?? 50;
  const log: LogEntryDirective[] = [];
  const prompts: UiPromptDirective[] = [];
  let promptCount = 0;
  let state: EngineState | undefined;
  let steps = 0;

  const finish = (
    outcome: AutoplayResult['outcome'],
    reason: string | null,
    fault?: string,
  ): AutoplayResult => ({
    outcome,
    reason,
    steps,
    month: state?.clock?.month ?? 0,
    turn: state?.clock?.turnInMonth ?? 0,
    ...(fault !== undefined ? { fault } : {}),
    log: log.slice(-logTail),
    prompts,
    promptCount,
  });

  try {
    let result = init(doc, {
      seed: opts.seed ?? SIM_SEED,
      playerCount: opts.playerCount ?? 1,
      resolver: opts.resolver,
    });
    for (;;) {
      state = result.state;
      for (const d of result.directives) {
        if (d.type === 'log.entry') log.push(d);
        else if (d.type === 'ui.prompt' && promptCount++ < promptLimit) prompts.push(d);
      }
      if (isTerminal(result.status)) {
        return finish(result.status as AutoplayResult['outcome'], state.outcome.reason);
      }
      if (!result.awaiting) {
        return finish(
          'fault',
          null,
          `engine stopped with status '${result.status}' and no input request`,
        );
      }
      if (steps >= cap) return finish('capped', `stopped after ${cap} steps (possible loop)`);
      const input = defaultInputFor(result.awaiting, state);
      if (!input) {
        return finish('fault', null, `no default input for request '${result.awaiting.id}'`);
      }
      result = step(state, input);
      steps++;
    }
  } catch (e) {
    return finish('fault', null, e instanceof Error ? e.message : String(e));
  }
}
