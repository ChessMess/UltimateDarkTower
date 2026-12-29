/**
 * PROTOTYPE 2, the open table. The table fills the window. What you can do with a place opens at that place; the heroes
 * lie along the near edge; danger is written on the buildings themselves.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { TowerBoardStage } from '@/lib/TowerBoardStage';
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
  Timeline,
} from './bits';
import { useFacts, type Facts } from './facts';
import { Here } from './Here';
import { homeOf, useHomeColours } from './home';
import { openPalette, Palette } from './Palette';
import { KINGDOM_AZ, Scene } from './scene';
import { Sigil, sigilToken } from './sigils';
import { Pin, usePicked, useSpaceClicks } from './spatial';
import '@/app/App.css';
import './two.css';

export default function Two() {
  const f = useFacts();
  useHomeColours();
  const [scene, setScene] = useState<Scene | null>(null);
  const [ready, setReady] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const [assign, setAssign] = useState(false);
  const [tags, setTags] = useState(false);
  const [picked, unpick] = usePicked();
  const select = useSelectOnBoard();
  const { dropSkull } = useTowerActions();
  const { advanceTurn, retreatTurn, dismissReminder } = useProgressActions();
  useSpaceClicks(scene);
  useEffect(() => () => scene?.dispose(), [scene]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && unpick();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  });
  const look = (location?: string, far = 1.45) => {
    const shot = location && ready && scene?.close(location, far);
    if (shot) void scene!.fly(shot, 1.1);
  };
  const heroes = f.session.playerBoards;
  const open = heroes.find((pb) => pb.heroId === sheet);
  const at = picked && f.board ? (f.board.tokens[picked.id]?.location ?? picked.location) : null;

  return (
    <div className="proto two">
      <StaleSessionDialog />
      <CompanionStart />
      <Palette onRun={(c) => look(c.at)} />
      <TowerBoardStage
        className="bare"
        tokenImage={(ref) => (ref.kind === 'hero' ? sigilToken(ref.id, homeOf(ref.id)) : null)}
        onReady={(stage) => {
          stage.setDisplayMode('3d');
          const s = new Scene(stage);
          s.setInset({ bottom: 130 });
          s.whenReady(() => {
            s.cut({ ...s.home(-0.5), far: 3.4, el: 0.5 });
            void s.fly(s.home(0), 2.2, 'power3.out');
            setReady(true);
          });
          setScene(s);
        }}
      />

      {ready && scene && <Tags f={f} scene={scene} all={tags} quiet={!!picked} />}
      {ready && scene && picked && at && (
        <Pin
          scene={scene}
          location={at}
          kind={picked.kind === 'adversary' ? 'foe' : picked.kind}
          keepIn
          className="pin-here"
          key={at}
        >
          <Here f={f} location={at} picked={picked.id} onClose={unpick} />
        </Pin>
      )}

      <header className="when">
        <h1>
          Month {f.month}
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
      </header>

      <nav className="tools">
        <button className="ask" onClick={openPalette}>
          Say what happened <kbd>/</kbd>
        </button>
        <button aria-pressed={tags} onClick={() => setTags(!tags)}>
          Buildings
        </button>
        <button popoverTarget="two-game">Game</button>
        <div popover="auto" id="two-game" className="pop">
          <SessionBar />
          <TowerPanel />
          {companionLink ? <CompanionPanel /> : <BridgePanel />}
        </div>
      </nav>

      <aside className="threats" aria-label="Threats">
        {f.threats.map((t) => (
          <Threat
            key={t.level}
            t={t}
            f={f}
            onLook={(id, location) => {
              select({ kind: 'foe', id, location });
              look(location);
            }}
          />
        ))}
        {f.adversary?.location && (
          <button
            className="lord"
            onClick={() => {
              select({ kind: 'adversary', id: f.adversary!.id, location: f.adversary!.location! });
              look(f.adversary!.location!);
            }}
          >
            Adversary at {f.adversary.location}
          </button>
        )}
      </aside>

      <aside className="notes" aria-live="polite">
        <ArrivalNote />
        <LostMonumentNote />
        {f.reminders.map((r) => (
          <p key={r.id} className={`warn ${r.tone}`}>
            {r.text}
            <button onClick={() => dismissReminder(r.id)} aria-label="Dismiss">
              ✕
            </button>
          </p>
        ))}
        <GuildsSection />
      </aside>

      {ready && scene && <Compass scene={scene} />}

      <footer>
        <div className="dock">
          {heroes.length === 0 && companionLink && f.session.config.seed && (
            <ChooseHeroes key={f.session.meta.id} count={f.session.config.playerCount} />
          )}
          {heroes.map((pb) => (
            <article
              key={pb.heroId}
              className={`hero k-${pb.homeKingdom}${picked?.id === pb.heroId ? ' is-picked' : ''}`}
            >
              <button
                className="who"
                title={`Find ${heroName(pb.heroId)}`}
                onClick={() => {
                  const location = f.where(pb.heroId);
                  if (!location) return;
                  select({ kind: 'hero', id: pb.heroId, location });
                  look(location);
                }}
              >
                <Sigil hero={pb.heroId} kingdom={pb.homeKingdom} size={42} />
                <span>
                  <strong>{heroName(pb.heroId)}</strong>
                  <small>{f.where(pb.heroId) ?? 'not on the board'}</small>
                </span>
              </button>
              <div className="hold">
                <Resource pb={pb} name="warriors" label="warriors" />
                <Resource pb={pb} name="spirit" label="spirit" />
              </div>
              <div className="foot">
                <Corruption pb={pb} />
                {f.glyphs[pb.homeKingdom].map((g) => (
                  <Glyph key={g} name={g} />
                ))}
                <button className="board" onClick={() => setSheet(pb.heroId)}>
                  Hero board
                </button>
              </div>
            </article>
          ))}
        </div>
        <div className="tower">
          {f.pending.map(({ kind, n }) => (
            <PendingNote key={kind} kind={kind} n={n} />
          ))}
          {f.pending.some((p) => p.kind === 'plain') && (
            <button className="all" onClick={() => setAssign(true)}>
              Place them all…
            </button>
          )}
          <button className="drop" onClick={dropSkull} disabled={f.waiting}>
            Drop skull
            <small className={f.left !== null && f.left <= 2 ? 'is-near' : ''}>
              {f.waiting ? (
                'your app isn’t ready'
              ) : (
                <>
                  <Count value={f.left ?? 0} /> left
                </>
              )}
            </small>
          </button>
        </div>
      </footer>
      {assign && <SkullAssignDialog onClose={() => setAssign(false)} />}
      {open && <HeroSheet pb={open} onClose={() => setSheet(null)} />}
    </div>
  );
}

/** Turns with the table, so a letter is where its kingdom is. */
export function Compass({ scene }: { scene: Scene }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(
    () => scene.onFrame(() => ref.current?.style.setProperty('--turn', `${scene.shot().az}rad`)),
    [scene],
  );
  return (
    <nav ref={ref} className="compass" aria-label="Turn the table">
      {KINGDOMS.map((k) => (
        <button
          key={k}
          className={`k-${k}`}
          onClick={() => scene.fly(scene.home(KINGDOM_AZ[k]))}
          aria-label={`Sit at the ${k}`}
          title={`Sit at the ${k}`}
        >
          {k[0].toUpperCase()}
        </button>
      ))}
    </nav>
  );
}

function PendingNote({ kind, n }: { kind: SkullKind; n: number }) {
  const sides = useSkullSides(kind).map(([s, count]) => `${count} ${s}`);
  return (
    <p className="fell">
      {n} {kind === 'plain' ? '' : `${kind} `}skull{n > 1 ? 's' : ''} fell out
      {sides.length ? `: ${sides.join(', ')}` : ''}. Click a building’s <b>+</b>
    </p>
  );
}

/** On the buildings: how close each is to falling, and where a skull that fell out can go. */
export function Tags({
  f,
  scene,
  all,
  quiet,
}: {
  f: Facts;
  scene: Scene;
  all: boolean;
  quiet?: boolean;
}) {
  const kind = f.pending[0]?.kind ?? 'plain';
  const { placeSkulls } = useSkullPool(kind);
  const sides = useSkullSides(kind).map(([s]) => s);
  const place = useCallback(
    (name: string) => placeSkulls({ [name]: 1 }, kind),
    [placeSkulls, kind],
  );
  return (
    <div className="tags">
      {f.buildings.map((b) => {
        const wants =
          f.pending.length > 0 && !b.destroyed && (sides.length === 0 || sides.includes(b.kingdom));
        const near = !b.destroyed && b.skulls >= b.limit - 1;
        if ((!wants && !near && !all) || quiet) return null;
        return (
          <Pin key={b.name} scene={scene} location={b.name} kind="building" lift={0.085}>
            {wants ? (
              <button
                className={`tag wants${near ? ' near' : ''}`}
                onClick={() => place(b.name)}
                aria-label={`Place a skull at ${b.name}`}
              >
                <SkullMeter b={b} />
                <b>+</b>
              </button>
            ) : (
              <span className={`tag${near ? ' near' : ''}`}>
                <SkullMeter b={b} />
              </span>
            )}
          </Pin>
        );
      })}
    </div>
  );
}

function Threat({
  t,
  f,
  onLook,
}: {
  t: Facts['threats'][number];
  f: Facts;
  onLook(id: string, location: string): void;
}) {
  const { setLevelStatus } = useBoardActions();
  const [at, setAt] = useState(0);
  const here = f.foes.filter((x) => x.art === t.id);
  return (
    <div className={`threat stat-${t.status}`}>
      <button
        className="face"
        title={here.length ? `Find ${t.name}` : `${t.name}: none on the board`}
        disabled={!here.length}
        onClick={() => {
          const foe = here[at % here.length];
          setAt(at + 1);
          onLook(foe.id, foe.location);
        }}
      >
        {t.id && <img src={foeArt(t.id)} alt="" />}
        <b>{t.count}</b>
      </button>
      <span>
        <strong>{t.name}</strong>
        <select
          value={t.status}
          aria-label={`${t.name} status`}
          onChange={(e) => setLevelStatus(t.level, e.target.value as never)}
        >
          {FOE_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </span>
    </div>
  );
}
