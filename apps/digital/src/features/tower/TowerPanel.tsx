/**
 * Tower control panel (PRD-01). UTDD is a software stand-in for the physical tower, so it
 * surfaces only the two actions a player physically performs on the real tower:
 *
 *   • Drop a skull  — the mandatory end-of-turn action; increments the skull-drop count.
 *   • Break a seal  — snap a seal to reveal its glyph (tap again to undo a mistake).
 *
 * Drum rotation, lights, and sounds are driven by the official app, not the player, so they
 * are intentionally absent here; the bridge (PRD-05, see `BridgePanel`) drives them through
 * the same `TowerStateSource`. Every action flows through the store → source → shared 3D scene.
 */
import {
  useCollectMode,
  useSession,
  useSkullSupply,
  useTowerActions,
  useTowerState,
} from '@/lib/hooks';
import { glyphsFacing } from '@/lib/glyphs';
import type { SealRef } from '@/sources/types';
import { companionLink, useGameStore } from '@/state/gameStore';

const SIDES = ['north', 'east', 'south', 'west'] as const;
const LEVELS = ['top', 'middle', 'bottom'] as const;
const COLLECT_MODES = [
  { value: 'auto', label: 'Auto' },
  { value: 'click', label: 'Click' },
  { value: 'off', label: 'Off' },
] as const;

const sealKey = (level: string, side: string) => `${level}:${side}`;

export function TowerPanel() {
  const { skullDropCount, brokenSeals, drumPositions } = useTowerState();
  const glyphs = SIDES.flatMap((side) =>
    glyphsFacing(side, drumPositions, brokenSeals).map((g) => `${g} ${side}`),
  );
  const covenant = useSession().config.expansions?.includes('covenant');
  const { dropSkull, dropExtraSkull, dropDoomSkull, breakSeal, restoreSeal } = useTowerActions();
  const { mode, setMode } = useCollectMode();
  const supply = useSkullSupply();
  // A skull the app ignored would lie in the tower without having ended a turn.
  const waiting = useGameStore(
    (s) => companionLink !== null && !(s.companionStatus === 'connected' && s.dropsAllowed),
  );

  const broken = new Set(brokenSeals.map((s) => sealKey(s.level, s.side)));
  const toggleSeal = (seal: SealRef) =>
    broken.has(sealKey(seal.level, seal.side)) ? restoreSeal(seal) : breakSeal(seal);

  return (
    <section className="panel">
      <h2>Tower</h2>

      <div className="stat">
        <span className="stat-label">Skulls dropped</span>
        <span className="stat-value">{skullDropCount}</span>
      </div>
      {glyphs.length > 0 && (
        <p className="tower-glyphs">
          <span className="stat-label">Glyphs showing:</span> {glyphs.join(', ')}
        </p>
      )}
      {supply.left !== null && (
        <div className="stat">
          <span className="stat-label">Skulls left</span>
          <button
            onClick={() => supply.adjust(-1)}
            disabled={!supply.left}
            aria-label="Fewer skulls left"
          >
            −
          </button>
          <span className="stat-value">{supply.left}</span>
          <button onClick={() => supply.adjust(1)} aria-label="More skulls left">
            +
          </button>
        </div>
      )}
      {supply.left === 0 && (
        <p className="reminder reminder-danger" role="status">
          No skulls are left. If you must take one now, you lose the game.
        </p>
      )}
      {supply.left !== null && supply.left > 0 && supply.left <= 2 && (
        <p className="reminder reminder-info" role="status">
          Nearly out of skulls. Cleanse a building soon: you lose if you must take one and can’t.
        </p>
      )}
      <button className="tower-drop" onClick={dropSkull} disabled={waiting}>
        Drop skull
      </button>
      {waiting && <p className="muted">Your app isn’t taking a skull now. Look there first.</p>}

      {companionLink && (
        <button onClick={dropExtraSkull} disabled={supply.left === 0}>
          Drop a skull for a card or event (your turn goes on)
        </button>
      )}
      {covenant && (
        <button onClick={dropDoomSkull}>Drop doom skull (only when an event says so)</button>
      )}

      <details>
        <summary>Collecting fallen skulls</summary>
        <p className="muted">
          Auto sweeps them off the board floor; Click collects one at a time; Off leaves them for
          the assign dialog's pool stepper.
        </p>
        <div className="collect-mode-grid">
          {COLLECT_MODES.map((m) => (
            <button
              key={m.value}
              className={`seal-btn${mode === m.value ? ' is-broken' : ''}`}
              aria-pressed={mode === m.value}
              onClick={() => setMode(m.value)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </details>

      <details>
        <summary>Seals ({brokenSeals.length} broken)</summary>
        <p className="muted">Tap a seal to break it and reveal its glyph. Tap again to undo.</p>
        <div className="seal-grid">
          {LEVELS.map((level) =>
            SIDES.map((side) => {
              const isBroken = broken.has(sealKey(level, side));
              return (
                <button
                  key={`${level}-${side}`}
                  className={`seal-btn${isBroken ? ' is-broken' : ''}`}
                  title={`${level} ${side}${isBroken ? ' — broken' : ''}`}
                  aria-pressed={isBroken}
                  onClick={() => toggleSeal({ level, side })}
                >
                  {level[0].toUpperCase()}
                  {side[0].toUpperCase()}
                </button>
              );
            }),
          )}
        </div>
      </details>

      {!companionLink && (
        <p className="muted tower-note">
          Drums, lights &amp; sounds are driven by the game&apos;s app. Connect it below to have
          them animate here; otherwise mirror the app by hand.
        </p>
      )}
    </section>
  );
}
