/**
 * Whole-game controls (PRD-04): the single GameSession is saved / loaded / exported /
 * imported here. Save & load use localStorage; export/copy + import are the "share with a
 * friend" path. This is a thin UI over the store's session actions.
 */
import { useRef, useState } from 'react';
import { companionLink, useGameStore } from '@/state/gameStore';
import { LogDialog } from './LogDialog';
import { NewGameWizard } from './NewGameWizard';

export function SessionBar() {
  const saveSession = useGameStore((s) => s.saveSession);
  const resetSession = useGameStore((s) => s.resetSession);
  const loadSession = useGameStore((s) => s.loadSession);
  const exportSession = useGameStore((s) => s.exportSession);
  const copySession = useGameStore((s) => s.copySession);
  const importSessionText = useGameStore((s) => s.importSessionText);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<string>('');
  const [showWizard, setShowWizard] = useState(false);
  const [showLog, setShowLog] = useState(false);

  const flash = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus(''), 2500);
  };

  const guard = (fn: () => void, ok: string) => () => {
    try {
      fn();
      flash(ok);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Something went wrong.');
    }
  };

  const onImportFile = async (file: File) => {
    try {
      importSessionText(await file.text());
      flash('Imported game.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Import failed.');
    }
  };

  return (
    <div className="session-bar">
      {/* A companion app starts a linked game, and sets it up. */}
      {!companionLink && (
        <button
          onClick={(e) => {
            e.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
            setShowWizard(true);
          }}
        >
          New
        </button>
      )}
      <button
        onClick={guard(() => {
          if (
            window.confirm(
              companionLink
                ? 'Put this table back to its setup? Foes that arrived since are taken off, and the app won’t place them again.'
                : 'Restart this game from its setup? Tower, board, and progress reset.',
            )
          )
            resetSession();
        }, 'Reset.')}
      >
        Reset
      </button>
      {/* A companion app keeps a linked game. These are for this page's own one, and would mix the two. */}
      {!companionLink && (
        <>
          <button onClick={guard(saveSession, 'Saved.')}>Save</button>
          <button onClick={guard(() => loadSession() || flashThrow(), 'Loaded.')}>Load</button>
        </>
      )}
      <button onClick={guard(exportSession, 'Exported file.')}>Export</button>
      <button
        onClick={() => {
          copySession().then(
            () => flash('Copied JSON.'),
            () => flash('Clipboard blocked.'),
          );
        }}
      >
        Copy
      </button>
      <button onClick={() => fileRef.current?.click()}>Import</button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void onImportFile(file);
          e.target.value = ''; // allow re-importing the same file
        }}
      />
      <button
        onClick={(e) => {
          e.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
          setShowLog(true);
        }}
      >
        Log
      </button>
      <a href={otherScreen()}>{isClassic() ? 'New look' : 'Classic look'}</a>
      {status && <span className="session-status">{status}</span>}
      {showLog && <LogDialog onClose={() => setShowLog(false)} />}
      {showWizard && <NewGameWizard onClose={() => setShowWizard(false)} />}
    </div>
  );
}

const isClassic = () => new URLSearchParams(location.search).has('classic');
/** The same page and game on the other screen. */
function otherScreen(): string {
  const q = new URLSearchParams(location.search);
  if (isClassic()) q.delete('classic');
  else q.set('classic', '');
  return q.size ? `?${q}` : location.pathname;
}

/** loadSession() returns false when there's no save; turn that into a user-facing message. */
function flashThrow(): never {
  throw new Error('No saved game found.');
}
