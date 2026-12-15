// L4: does the engine accept the document? Moved from apps/player/src/game/index.ts so the MCP
// server's validate tool and the Player run the exact same check. Runs only after L1–L3 pass
// (runScenarioValidation gates it). Like the Player, it calls init without a resolver.
import { init, type InitOpts } from '@udtc/engine';
import type { LayerResult } from '../validate-scenario';

export const PLAYER_SEED = 'player-runtime-seed';

export function l4EngineCheck(
  doc: unknown,
  opts: InitOpts = { seed: PLAYER_SEED, playerCount: 1 },
): LayerResult {
  try {
    init(doc, opts);
    return { ok: true, errors: [] };
  } catch (e) {
    return { ok: false, errors: [String(e)] };
  }
}
