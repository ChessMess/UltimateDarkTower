/**
 * PROTOTYPE 1, the war room. The same three columns as today, put in order: every hero on the left at once, the table in
 * the middle without its bars, the realm on the right until a piece is picked, and the turn along the bottom.
 */
import { useCallback, useEffect, useState } from 'react';
import { TowerBoardStage } from '@/lib/TowerBoardStage';
import { BoardInspector } from '@/features/board/BoardInspector';
import { BoardPalette } from '@/features/board/BoardPalette';
import { SkullAssignDialog } from '@/features/board/SkullAssignDialog';
import { ChooseHeroes } from '@/features/player-board/ChooseHeroes';
import { GuildsSection } from '@/features/player-board/GuildsSection';
import { SessionBar } from '@/features/session/SessionBar';
import { StaleSessionDialog } from '@/features/session/StaleSessionDialog';
import { BridgePanel } from '@/features/tower/BridgePanel';
import {
  ArrivalNote,
  CompanionPanel,
  CompanionStart,
  LostMonumentNote,
} from '@/features/tower/CompanionPanel';
import { TowerPanel } from '@/features/tower/TowerPanel';
import {
  useBoardActions,
  useBoardSelection,
  usePickOnBoard,
  useProgressActions,
  useSelectOnBoard,
  useSkullPool,
  useSkullSides,
  useTowerActions,
} from '@/lib/hooks';
import { heroName, KINGDOMS } from '@/features/board/boardData';
import { FOE_STATUSES } from '@/lib/udtData';
import { companionLink } from '@/state/gameStore';
import type { SkullKind } from '@/session';
import {
  Corruption,
  Count,
  foeArt,
  Glyph,
  HeroSheet,
  Resource,
  SkullMeter,
  statusStep,
  Timeline,
} from './bits';
import { useFacts, type Facts } from './facts';
import { homeOf, useHomeColours } from './home';
import { openPalette, Palette } from './Palette';
import { KINGDOM_AZ, Scene } from './scene';
import { Sigil, sigilToken } from './sigils';
import './one.css';
import '@/app/App.css';

export default function One() {
  const f = useFacts();
  useHomeColours();
  const [scene, setScene] = useState<Scene | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [assign, setAssign] = useState(false);
  const selection = useBoardSelection();
  const heroes = f.session.playerBoards;
  const open = heroes.find((pb) => pb.heroId === sheet);
  const { dropSkull } = useTowerActions();
  const { advanceTurn, retreatTurn, dismissReminder } = useProgressActions();
  useEffect(() => () => scene?.dispose(), [scene]);
  const look = (location?: string) => {
    const shot = location && scene?.close(location, 1.7);
    if (shot) void scene!.fly(shot, 1);
  };

  return (
    <div className="proto one">
      <StaleSessionDialog />
      <CompanionStart />
      <Palette onRun={(c) => look(c.at)} />
      <header>
        <div className="when">
          <h1>
            Month {f.month}{' '}
            <span>
              turn {f.turn}
              {companionLink ? '' : ` of ${f.turns}`}
            </span>
          </h1>
          <Timeline f={f} />
          {!companionLink && (
            <span className="step">
              <button onClick={retreatTurn} aria-label="Back a turn">
                ‹
              </button>
              <button onClick={advanceTurn} aria-label="On a turn">
                ›
              </button>
            </span>
          )}
        </div>
        <button className="ask" onClick={openPalette}>
          Say what happened <kbd>/</kbd>
        </button>
        <button popoverTarget="one-game">Game</button>
        <div popover="auto" id="one-game" className="pop pop-game">
          <SessionBar />
          <TowerPanel />
          {companionLink ? <CompanionPanel /> : <BridgePanel />}
        </div>
      </header>

      <aside className="heroes" aria-label="Heroes">
        {heroes.length === 0 && companionLink && f.session.config.seed && (
          <ChooseHeroes key={f.session.meta.id} count={f.session.config.playerCount} />
        )}
        {heroes.map((pb) => (
          <article
            key={pb.heroId}
            className={`hero k-${pb.homeKingdom}${selection?.id === pb.heroId ? ' is-picked' : ''}`}
          >
            <button className="who" onClick={() => setSheet(pb.heroId)}>
              <Sigil hero={pb.heroId} kingdom={pb.homeKingdom} size={46} />
              <span>
                <strong>{heroName(pb.heroId)}</strong>
                <small>{f.where(pb.heroId) ?? 'not on the board'}</small>
              </span>
              <Corruption pb={pb} />
            </button>
            <div className="hold">
              <Resource pb={pb} name="warriors" label="warriors" />
              <Resource pb={pb} name="spirit" label="spirit" />
            </div>
            {f.glyphs[pb.homeKingdom].length > 0 && (
              <p className="cost">
                {f.glyphs[pb.homeKingdom].map((g) => (
                  <Glyph key={g} name={g} />
                ))}
                {f.glyphs[pb.homeKingdom].join(' and ')}{' '}
                {f.glyphs[pb.homeKingdom].length > 1 ? 'cost 1 spirit each' : 'costs 1 spirit'}
              </p>
            )}
          </article>
        ))}
      </aside>

      <main>
        <Stage onScene={setScene} />
        <nav className="compass" aria-label="Turn the table">
          <button onClick={() => scene?.fly(scene.home())}>Whole table</button>
          {KINGDOMS.map((k) => (
            <button
              key={k}
              className={`k-${k}`}
              onClick={() => scene?.fly(scene.home(KINGDOM_AZ[k]))}
            >
              {k}
            </button>
          ))}
        </nav>
      </main>

      <aside className="realm" aria-label={selection ? 'Picked piece' : 'The realm'}>
        <ArrivalNote />
        <LostMonumentNote />
        {selection ? <Picked /> : <Realm f={f} look={look} onDismiss={dismissReminder} />}
      </aside>

      <footer>
        <PlaceButton />
        <div className="pool">
          {f.pending.map(({ kind, n }) => (
            <Pending key={kind} kind={kind} n={n} />
          ))}
          {f.pending.some((p) => p.kind === 'plain') && (
            <button onClick={() => setAssign(true)}>Place all…</button>
          )}
        </div>
        <p className={`left${f.left !== null && f.left <= 2 ? ' is-near' : ''}`}>
          <Count value={f.left ?? 0} /> skulls left
        </p>
        <button
          className="drop"
          onClick={dropSkull}
          disabled={f.waiting}
          title={f.waiting ? 'Your app isn’t taking a skull now' : undefined}
        >
          Drop skull
        </button>
      </footer>
      {assign && <SkullAssignDialog onClose={() => setAssign(false)} />}
      {open && <HeroSheet pb={open} onClose={() => setSheet(null)} />}
    </div>
  );
}

function Stage({ onScene }: { onScene(s: Scene): void }) {
  return (
    <TowerBoardStage
      className="bare"
      tokenImage={(ref) => (ref.kind === 'hero' ? sigilToken(ref.id, homeOf(ref.id)) : null)}
      onReady={(stage) => {
        stage.setDisplayMode('3d');
        const scene = new Scene(stage);
        scene.whenReady(() => scene.cut(scene.home(0)));
        onScene(scene);
      }}
    />
  );
}

function Picked() {
  const select = useSelectOnBoard();
  return (
    <>
      <button className="back" onClick={() => select(null as never)}>
        ‹ The realm
      </button>
      <BoardInspector />
    </>
  );
}

function Realm({
  f,
  look,
  onDismiss,
}: {
  f: Facts;
  look(l?: string): void;
  onDismiss(id: string): void;
}) {
  const { setLevelStatus } = useBoardActions();
  const select = useSelectOnBoard();
  return (
    <>
      {f.reminders.map((r) => (
        <p key={r.id} className={`warn ${r.tone}`}>
          {r.text}
          <button onClick={() => onDismiss(r.id)} aria-label="Dismiss">
            ✕
          </button>
        </p>
      ))}
      <h2>Threats</h2>
      {f.threats.map((t) => (
        <div key={t.level} className={`threat stat-${t.status}`}>
          {t.id && <img src={foeArt(t.id)} alt="" />}
          <span>
            <strong>{t.name}</strong>
            <small>{t.count === 0 ? 'none here' : `${t.count} on the board`}</small>
          </span>
          <label>
            <select
              value={t.status}
              aria-label={`${t.name} status`}
              onChange={(e) => setLevelStatus(t.level, e.target.value as never)}
            >
              {FOE_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <i className="steps" aria-hidden="true">
            {FOE_STATUSES.map((s, i) => (
              <b key={s} className={i <= statusStep(t.status) ? 'on' : ''} />
            ))}
          </i>
        </div>
      ))}
      <h2>Buildings</h2>
      <div className="lands">
        {KINGDOMS.map((k) => (
          <section key={k} className={`k-${k}`}>
            <h3>{k}</h3>
            {f.buildings
              .filter((b) => b.kingdom === k)
              .map((b) => (
                <button
                  key={b.name}
                  title={`${b.name}, ${b.type}`}
                  onClick={() => {
                    select({ kind: 'building', id: b.name, location: b.name });
                    look(b.name);
                  }}
                >
                  <span>{b.type}</span>
                  <SkullMeter b={b} />
                </button>
              ))}
          </section>
        ))}
      </div>
      <GuildsSection />
    </>
  );
}

function Pending({ kind, n }: { kind: SkullKind; n: number }) {
  const { placeSkulls } = useSkullPool(kind);
  const sides = useSkullSides(kind).map(([s]) => s);
  const pick = usePickOnBoard(
    useCallback(
      (location: string) => {
        placeSkulls({ [location]: 1 }, kind);
        return n > 1;
      },
      [placeSkulls, kind, n],
    ),
  );
  const name = `${n} ${kind === 'plain' ? '' : `${kind} `}skull${n > 1 ? 's' : ''}`;
  return (
    <button
      className="pending"
      onClick={() =>
        pick.armed
          ? pick.cancel()
          : pick.arm({ kind: 'building', label: name, targets: 'buildings' })
      }
    >
      {pick.armed
        ? `Click a building. ${n} left. Cancel`
        : `Place ${name}${sides.length ? `, ${sides.join(' and ')}` : ''}`}
    </button>
  );
}

function PlaceButton() {
  return (
    <>
      <button popoverTarget="one-place">Place a piece…</button>
      <div popover="auto" id="one-place" className="pop pop-place">
        <BoardPalette />
      </div>
    </>
  );
}
