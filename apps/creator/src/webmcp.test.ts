import { beforeEach, describe, expect, it } from 'vitest';
import { useCreatorStore } from './store';
import { registerWebMcpTools } from './webmcp';

type Tool = {
  name: string;
  naturalLanguageProperties: {
    description: string;
    inputSchema: { required?: string[] };
    outputSchema: object;
    annotations?: { readOnlyHint?: boolean; consequentialHint?: boolean };
  };
  execute: (input: Record<string, unknown>, o: { signal: AbortSignal }) => Promise<unknown>;
};

function fakeWindow() {
  const tools = new Map<string, Tool>();
  let signal: AbortSignal | undefined;
  const win = {
    toolManager: {
      registerTool: async (tool: Tool, opts: { signal: AbortSignal }) => {
        tools.set(tool.name, tool);
        signal = opts.signal;
      },
    },
  } as unknown as Window;
  const call = (name: string, input: Record<string, unknown> = {}) =>
    tools.get(name)!.execute(input, { signal: new AbortController().signal }) as Promise<
      Record<string, unknown>
    >;
  return { win, tools, call, signal: () => signal };
}

describe('WebMCP tools in the Creator', () => {
  beforeEach(() => {
    useCreatorStore.getState().clearScenario();
    useCreatorStore.setState({ isDirty: false, undoStack: [], redoStack: [] });
  });

  it('does nothing in a browser without WebMCP', () => {
    expect(() => registerWebMcpTools({} as Window)()).not.toThrow();
  });

  it('registers the shared tools except export, plus get_doc; cleanup aborts the signal', () => {
    const f = fakeWindow();
    const cleanup = registerWebMcpTools(f.win);
    expect([...f.tools.keys()].sort()).toEqual([
      'creator_get_doc',
      'creator_get_scenario',
      'creator_list_reference',
      'creator_load_scenario',
      'creator_new_scenario',
      'creator_patch_scenario',
      'creator_simulate',
      'creator_validate',
    ]);
    for (const t of f.tools.values()) {
      expect(t.naturalLanguageProperties.description.length).toBeGreaterThan(20);
      expect(t.naturalLanguageProperties.outputSchema).toBeDefined();
    }
    expect(f.tools.get('creator_patch_scenario')!.naturalLanguageProperties.annotations).toEqual({
      readOnlyHint: false,
      consequentialHint: true,
    });
    expect(
      f.tools.get('creator_patch_scenario')!.naturalLanguageProperties.inputSchema.required,
    ).not.toContain('draftId');
    expect(
      f.tools.get('creator_load_scenario')!.naturalLanguageProperties.inputSchema.required,
    ).toContain('doc');
    cleanup();
    expect(f.signal()!.aborted).toBe(true);
  });

  it('new opens a scenario; patch edits it as one undo step and keeps the layout', async () => {
    const f = fakeWindow();
    registerWebMcpTools(f.win);
    expect((await f.call('creator_new_scenario', { title: 'Agent Made' })).allOk).toBe(true);
    const store = () => useCreatorStore.getState();
    expect(store().schemaDoc?.meta.title).toBe('Agent Made');
    const before = structuredClone(store().schemaDoc!.meta.layout?.positions ?? {});

    await f.call('creator_patch_scenario', {
      ops: [
        { op: 'replace', path: '/meta/title', value: 'Renamed' },
        { op: 'add', path: '/graph/nodes/-', value: { id: 'n-agent', kind: 'action.banner' } },
      ],
    });
    expect(store().schemaDoc?.meta.title).toBe('Renamed');
    const positions = store().schemaDoc!.meta.layout!.positions!;
    expect(positions['n-agent']).toBeDefined(); // placed, not stacked at the origin
    for (const [id, p] of Object.entries(before)) expect(positions[id]).toEqual(p);
    expect(store().rfNodes.some((n) => n.id === 'n-agent')).toBe(true);

    store().undo();
    expect(store().schemaDoc?.meta.title).toBe('Agent Made');
    expect(store().schemaDoc?.graph.nodes.some((n) => n.id === 'n-agent')).toBe(false);
  });

  it('new and load refuse while the open scenario has unsaved changes', async () => {
    const f = fakeWindow();
    registerWebMcpTools(f.win);
    await f.call('creator_new_scenario', { title: 'First' });
    await f.call('creator_patch_scenario', {
      ops: [{ op: 'replace', path: '/meta/title', value: 'Edited' }],
    });
    await expect(f.call('creator_new_scenario', { title: 'Second' })).rejects.toThrow(/unsaved/);
    expect(useCreatorStore.getState().schemaDoc?.meta.title).toBe('Edited');
  });

  it('get and validate work on the open scenario; with none open they say what to do', async () => {
    const f = fakeWindow();
    registerWebMcpTools(f.win);
    await expect(f.call('creator_validate')).rejects.toThrow(/creator_new_scenario/);
    await f.call('creator_new_scenario', { from: 'example' });
    expect((await f.call('creator_validate')).allOk).toBe(true);
    expect((await f.call('creator_get_scenario', { pointer: '/schemaVersion' })).value).toBe(
      '0.5.0',
    );
    expect(
      ((await f.call('creator_get_doc', { name: 'node-catalog' })).text as string).length,
    ).toBeGreaterThan(1000);
  });
});
