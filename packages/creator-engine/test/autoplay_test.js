// autoplay_test.js — the shared default-input autoplay (used by the Creator simulator and the MCP
// playtest tool) drives goldenFull to a terminal outcome without faulting, and reports faults and
// the step cap as outcomes rather than throwing.
const { autoplay } = require('../dist/autoplay');
const { goldenFull } = require('../dist/golden-fixture');

let pass = 0,
  fail = 0;
function ok(name, cond, extra) {
  if (cond) {
    pass++;
    console.log('PASS  ' + name);
  } else {
    fail++;
    console.log('XXXX  ' + name + (extra ? '  — ' + extra : ''));
  }
}

const full = autoplay(goldenFull);
ok(
  'goldenFull autoplays to a terminal outcome without faulting',
  ['won', 'lost', 'ended'].includes(full.outcome),
  JSON.stringify({ outcome: full.outcome, fault: full.fault, steps: full.steps }),
);
ok('the run took at least one step', full.steps > 0);
ok('log tail is capped', full.log.length <= 20 && full.log.every((d) => d.type === 'log.entry'));

const again = autoplay(goldenFull);
ok(
  'same seed, same run (deterministic)',
  again.outcome === full.outcome && again.steps === full.steps,
);

const broken = autoplay({ not: 'a scenario' });
ok(
  'an unloadable doc is a fault outcome, not a throw',
  broken.outcome === 'fault' && !!broken.fault,
);

ok(
  'prompts: ui.prompt directives in play order, capped by promptLimit, with the total count',
  Array.isArray(full.prompts) &&
    full.prompts.length > 0 &&
    full.prompts.every((p) => p.type === 'ui.prompt') &&
    full.promptCount >= full.prompts.length &&
    autoplay(goldenFull, { promptLimit: 2 }).prompts.length === 2,
  `${full.prompts.length}/${full.promptCount}`,
);

const capped = autoplay(goldenFull, { cap: 1 });
ok('hitting the cap is reported as capped', capped.outcome === 'capped' && capped.steps === 1);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
