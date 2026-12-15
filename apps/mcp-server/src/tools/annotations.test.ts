/**
 * annotations.test.ts — which tools declare `readOnlyHint`.
 *
 * Clients use the hint to skip confirmation prompts, so a tool that moves the tower must never
 * carry it. Pinning the exact set catches both a mislabelled actuator and a new query tool that
 * forgot the hint.
 */

import { expect, it } from 'vitest';

import { registerConnectionTools } from './connection.js';
import { registerAudioTools } from './audio.js';
import { registerLightTools } from './lights.js';
import { registerDrumTools } from './drums.js';
import { registerSealTools } from './seals.js';
import { registerStateTools } from './state.js';
import { createHarness } from '../test-support/mcpHarness.js';

it('marks exactly the query tools read-only', async () => {
  const h = await createHarness([
    registerConnectionTools,
    registerAudioTools,
    registerLightTools,
    registerDrumTools,
    registerSealTools,
    registerStateTools,
  ]);
  const { tools } = await h.client.listTools();
  await h.close();

  const readOnly = tools.filter((t) => t.annotations?.readOnlyHint).map((t) => t.name);
  expect(readOnly.sort()).toEqual(
    [
      'tower_device_info',
      'tower_get_broken_seals',
      'tower_get_drum_positions',
      'tower_get_glyph',
      'tower_get_glyphs',
      'tower_get_state',
      'tower_glyphs_facing',
      'tower_is_responsive',
      'tower_is_seal_broken',
      'tower_list_sounds',
      'tower_skull_count',
      'tower_status',
    ].sort(),
  );
  expect(tools).toHaveLength(34);
});
