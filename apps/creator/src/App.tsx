import { useEffect, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import './App.css';
import { CreatorCanvas } from './canvas';
import { DeckBuilderView, DeckJsonPanel } from './decks';
import { DungeonBuilderView, DungeonJsonPanel } from './dungeons';
import { BoardBuilderView } from './boards';
import {
  PalettePanel,
  InspectorPanel,
  ProblemsPanel,
  RecoveryDialog,
  ScenarioBar,
  StaleScenarioDialog,
} from './editors';
import { HomebrewPages } from './homebrew/HomebrewPages';
import { SimulatorPanel } from './simulator';
import { useCreatorStore } from './store';
import {
  useDraftPersistence,
  loadDraft,
  clearDraft,
  CURRENT_SCHEMA_VERSION,
  isSupportedSchemaVersion,
  type DraftEnvelope,
} from './utils';
import { ThemeToggle } from '@udtc/theme';
import { registerWebMcpTools } from './webmcp';

type BottomTab = 'problems' | 'simulator';

const BOTTOM_COLLAPSED_KEY = 'udtc-bottom-collapsed';
// The README leads with the AI quick start and indexes every docs/creator guide.
const HELP_URL = 'https://github.com/ChessMess/UltimateDarkTower/blob/main/apps/creator/README.md';

function loadBottomCollapsed(): boolean {
  try {
    return localStorage.getItem(BOTTOM_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<BottomTab>('problems');
  const [focusMode, setFocusMode] = useState(false);
  // "What do you want to make?" lies over the editor, which keeps its scenario underneath.
  const [choosing, setChoosing] = useState(true);
  const [bottomCollapsed, setBottomCollapsed] = useState<boolean>(loadBottomCollapsed);
  // schemaDoc is always null on first mount (the store's initial state), so a lazy
  // initializer is sufficient to offer a recovered draft — no effect needed.
  const [pendingDraft, setPendingDraft] = useState<DraftEnvelope | null>(() => loadDraft());
  // Narrow selectors (one field each) — a whole-store subscription re-rendered App on every write.
  const schemaDoc = useCreatorStore((s) => s.schemaDoc);
  const validationResults = useCreatorStore((s) => s.validationResults);
  const loadScenario = useCreatorStore((s) => s.loadScenario);
  const centerView = useCreatorStore((s) => s.centerView);
  const setCenterView = useCreatorStore((s) => s.setCenterView);
  const draftSaveFailed = useCreatorStore((s) => s.draftSaveFailed);
  const staleScenario = useCreatorStore((s) => s.staleScenario);
  const dismissStaleScenario = useCreatorStore((s) => s.dismissStaleScenario);

  useDraftPersistence();
  // A scenario was opened, here or by a browser agent: show it.
  useEffect(
    () =>
      useCreatorStore.subscribe((now, before) => {
        if (now.schemaDoc && now.schemaDoc !== before.schemaDoc) setChoosing(false);
      }),
    [],
  );

  // WebMCP: expose the creator_* tools to a browser agent, when the browser supports it. The
  // cleanup unregisters them (StrictMode mounts twice in dev; a duplicate name is rejected).
  useEffect(() => registerWebMcpTools(), []);

  // Global undo/redo (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z, Ctrl+Y). Document-scoped (see store's
  // undoStack/redoStack), so it's wired here rather than in CreatorCanvas — Decks/Dungeons/Boards
  // mutate the document too (they route through the same commitDoc/commitLibrary tail) and should
  // be undoable from those views as well. Skipped while focus is in a text field so the browser's
  // own in-field undo (reverting a keystroke) isn't hijacked by a document-level jump.
  useEffect(() => {
    function isEditableTarget(el: EventTarget | null): boolean {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (isEditableTarget(e.target)) return;
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) useCreatorStore.getState().redo();
        else useCreatorStore.getState().undo();
      } else if (key === 'y') {
        e.preventDefault();
        useCreatorStore.getState().redo();
      }
    }

    if (choosing) return; // they'd change a scenario nobody can see
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [choosing]);

  // Migrate the legacy localStorage draft into the IndexedDB library, once. Adopting it writes a
  // real library entry and drops the old key, so this path runs at most one more time ever.
  const handleRestoreDraft = () => {
    if (!pendingDraft) return;
    // A draft stamped with an older schemaVersion is refused by loadScenario (it shows
    // StaleScenarioDialog instead of loading) — don't save-as/clearDraft in that case, or the
    // only copy of the stale draft is destroyed before the user can download it.
    if (!isSupportedSchemaVersion(pendingDraft.doc.schemaVersion)) {
      loadScenario(pendingDraft.doc, !pendingDraft.doc.meta.layout?.positions);
      setPendingDraft(null);
      return;
    }
    loadScenario(pendingDraft.doc, !pendingDraft.doc.meta.layout?.positions);
    void useCreatorStore
      .getState()
      .saveCurrentAs(pendingDraft.title || pendingDraft.doc.meta.title)
      .then(() => clearDraft());
    setPendingDraft(null);
  };

  const handleDiscardDraft = () => {
    clearDraft();
    setPendingDraft(null);
  };

  const handleDownloadStaleScenario = () => {
    if (!staleScenario) return;
    const title =
      typeof (staleScenario.meta as { title?: unknown } | undefined)?.title === 'string'
        ? ((staleScenario.meta as { title: string }).title ?? 'scenario')
        : 'scenario';
    const blob = new Blob([JSON.stringify(staleScenario, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Hand the current scenario to the Player via the shared same-origin IndexedDB. It has to be
  // saved first — the id IS the handoff, and an unsaved scenario doesn't have one. With no document
  // at all this is just the old plain link.
  const openInPlayerTitle = !schemaDoc
    ? 'Open the Player'
    : 'Save and open this scenario in the Player';

  const handleOpenInPlayer = async () => {
    if (!schemaDoc) {
      window.location.href = '../player/';
      return;
    }
    let id = useCreatorStore.getState().currentScenarioId;
    if (!id || useCreatorStore.getState().isDirty) {
      const saved = await useCreatorStore.getState().saveCurrent();
      if (!saved) {
        window.alert(
          "Couldn't save this scenario to the browser, so there's nothing to hand over. " +
            'Export it and import it in the Player instead.',
        );
        return;
      }
      id = useCreatorStore.getState().currentScenarioId;
    }
    window.location.href = id ? `../player/?scenario=${encodeURIComponent(id)}` : '../player/';
  };

  const toggleBottomCollapsed = () => {
    setBottomCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem(BOTTOM_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // ignore — private browsing / storage disabled
      }
      return next;
    });
  };

  const problemCount = validationResults
    ? validationResults.l1.errors.length +
      validationResults.l2.errors.length +
      validationResults.l3.errors.length
    : 0;

  return (
    <ReactFlowProvider>
      {choosing && (
        <HomebrewPages
          onEditor={() => setChoosing(false)}
          onNewScenario={() => {
            const { isDirty, setScenarioDialog } = useCreatorStore.getState();
            if (isDirty && !window.confirm('Discard unsaved changes and start a new scenario?'))
              return;
            setChoosing(false);
            setScenarioDialog('new');
          }}
        />
      )}
      <div
        inert={choosing}
        className={`creator-layout${focusMode ? ' creator-layout--focus' : ''}${
          centerView === 'decks' ? ' creator-layout--decks' : ''
        }${centerView === 'dungeons' ? ' creator-layout--dungeons' : ''}${
          centerView === 'boards' ? ' creator-layout--boards' : ''
        }${bottomCollapsed ? ' creator-layout--bottom-collapsed' : ''}`}
      >
        {/* Top bar */}
        <div className="creator-topbar">
          <span className="title">UltimateDarkTower Creator</span>
          {schemaDoc && (
            <>
              <span className="subtitle">|</span>
              <span className="subtitle">{schemaDoc.meta.title}</span>
              <span className="subtitle">v{schemaDoc.meta.scenarioVersion}</span>
            </>
          )}
          <span style={{ flex: 1 }} />
          {draftSaveFailed && (
            // Under localStorage this fired predictably at ~5 MB and was near-routine. An IndexedDB
            // write failure means quota exhaustion or eviction — rare, and much worse — so the
            // message says what to actually do about it.
            <span
              title="Couldn't save to this browser's storage — it may be full or restricted. Export your scenario now to avoid losing work."
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: '#fff',
                background: 'var(--c-warning)',
                borderRadius: 6,
                padding: '3px 9px',
                letterSpacing: 0.02,
              }}
            >
              ⚠ Save failed — export now
            </span>
          )}
          <a
            className="switch-link"
            href={HELP_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Creator guides, including making scenarios with an AI (opens in a new tab)"
          >
            Help
          </a>
          <button
            className="switch-link"
            onClick={() => void handleOpenInPlayer()}
            title={openInPlayerTitle}
          >
            {schemaDoc ? 'Open in Player →' : 'Player →'}
          </button>
          <ThemeToggle />
        </div>

        {/* Left: scenario actions above the node palette */}
        <div className="creator-palette">
          <ScenarioBar onNew={() => setChoosing(true)} />
          <PalettePanel />
        </div>

        {/* Center: Canvas | Decks | Dungeons | Boards switcher */}
        <div className="creator-canvas">
          <div className="creator-center-tabs">
            <button
              className={`creator-bottom-tab ${centerView === 'canvas' ? 'active' : ''}`}
              onClick={() => setCenterView('canvas')}
            >
              Canvas
            </button>
            <button
              className={`creator-bottom-tab ${centerView === 'decks' ? 'active' : ''}`}
              onClick={() => setCenterView('decks')}
            >
              Decks
            </button>
            <button
              className={`creator-bottom-tab ${centerView === 'dungeons' ? 'active' : ''}`}
              onClick={() => setCenterView('dungeons')}
            >
              Dungeons
            </button>
            <button
              className={`creator-bottom-tab ${centerView === 'boards' ? 'active' : ''}`}
              onClick={() => setCenterView('boards')}
            >
              Boards
            </button>
          </div>
          <div className="creator-center-content">
            {centerView === 'canvas' ? (
              <CreatorCanvas
                focusMode={focusMode}
                covered={choosing}
                onToggleFocusMode={() => setFocusMode((f) => !f)}
              />
            ) : centerView === 'decks' ? (
              <DeckBuilderView />
            ) : centerView === 'boards' ? (
              <BoardBuilderView />
            ) : (
              <DungeonBuilderView />
            )}
          </div>
        </div>

        {/* Right: Inspector (canvas) | Deck JSON (decks) | Dungeon JSON (dungeons).
            The Boards view collapses this column entirely — see .creator-layout--boards. */}
        <div className="creator-inspector">
          {centerView === 'decks' ? (
            <DeckJsonPanel />
          ) : centerView === 'dungeons' ? (
            <DungeonJsonPanel />
          ) : (
            <InspectorPanel />
          )}
        </div>

        {/* Bottom: Problems / Simulator */}
        <div className="creator-bottom">
          <div className="creator-bottom-tabs">
            <button
              type="button"
              className="palette-allbtn"
              onClick={toggleBottomCollapsed}
              aria-expanded={!bottomCollapsed}
              aria-label={bottomCollapsed ? 'Expand panel' : 'Collapse panel'}
              title={bottomCollapsed ? 'Expand panel' : 'Collapse panel'}
              style={{ marginLeft: 6, marginRight: 6, fontSize: 12, lineHeight: 1 }}
            >
              {bottomCollapsed ? '▸' : '▾'}
            </button>
            <button
              className={`creator-bottom-tab ${activeTab === 'problems' ? 'active' : ''}`}
              onClick={() => setActiveTab('problems')}
            >
              Problems
              {problemCount > 0 && (
                <span
                  style={{
                    marginLeft: 6,
                    background: 'var(--c-danger)',
                    color: '#fff',
                    borderRadius: 10,
                    padding: '1px 6px',
                    fontSize: 10,
                  }}
                >
                  {problemCount}
                </span>
              )}
            </button>
            <button
              className={`creator-bottom-tab ${activeTab === 'simulator' ? 'active' : ''}`}
              onClick={() => setActiveTab('simulator')}
            >
              Simulator (L4)
            </button>
          </div>
          <div className="creator-bottom-content">
            {activeTab === 'problems' && <ProblemsPanel />}
            {activeTab === 'simulator' && <SimulatorPanel />}
          </div>
        </div>
      </div>

      {pendingDraft && (
        <RecoveryDialog
          title={pendingDraft.title}
          savedAt={pendingDraft.savedAt}
          onRestore={handleRestoreDraft}
          onDiscard={handleDiscardDraft}
        />
      )}

      {staleScenario && (
        <StaleScenarioDialog
          foundVersion={
            typeof staleScenario.schemaVersion === 'string'
              ? staleScenario.schemaVersion
              : undefined
          }
          currentVersion={CURRENT_SCHEMA_VERSION}
          onDownload={handleDownloadStaleScenario}
          onDismiss={dismissStaleScenario}
        />
      )}
    </ReactFlowProvider>
  );
}
