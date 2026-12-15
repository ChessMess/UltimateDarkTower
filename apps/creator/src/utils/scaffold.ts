// scaffoldScenario/slugify live in the shared tool core (@udtc/adapters/tools) so the MCP server's
// "new scenario" tool builds the same document as the New Scenario dialog. Re-exported here with
// the Creator's own ScenarioDoc type.
import { scaffoldScenario as coreScaffold, type ScaffoldInput } from '@udtc/adapters/tools';
import type { ScenarioDoc } from '../types';

export { slugify } from '@udtc/adapters/tools';
export type { ScaffoldInput } from '@udtc/adapters/tools';

export const scaffoldScenario = (input: ScaffoldInput): ScenarioDoc =>
  coreScaffold(input) as ScenarioDoc;
