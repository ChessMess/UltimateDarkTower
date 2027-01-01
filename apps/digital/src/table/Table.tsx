/**
 * There are no panels to work the table with: you pick pieces up and put them down, hold
 * the skull until the tower takes it, and the world around the board shows how the game is going.
 */
// First, so that the table's own styles win over the shared ones.
import '@/app/App.css';
import './base.css';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { neighborsOf } from 'ultimatedarktowerboard';
import { adversaryName, heroName, KINGDOMS } from '@/features/board/boardData';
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
import { useBoardActions, useMedia, useProgressActions, useSelectOnBoard } from '@/lib/hooks';
import { TowerBoardStage } from '@/lib/TowerBoardStage';
import { activeHero } from '@/session';
import { companionLink, useGameStore } from '@/state/gameStore';
import { Deeds, HeroDeeds, Wheel } from './Actions';
import { Against, oddsAgainst } from './Advantages';
import { adversaryArt, statusStep } from './bits';
import { CARDS, HOME, useCamera } from './camera';
import { panelScale } from './phone';
import { useCarry, type Carried } from './carry';
import { useFacts } from './facts';
import { Here } from './Here';
import { Beyond, Codex, Tablet } from './HeroCard';
import { heroPiece, pieces, useHeroPieces } from './home';
import { CarryLabel, TokenNames } from './Labels';
import { Market, Stall, useSeats } from './Market';
import { useMarketVisit } from './marketVisit';
import { Omens, useAnnouncer, useOmens } from './omens';
import { Palette } from './Palette';
import { calm, KINGDOM_AZ, Scene } from './scene';
import { Seal } from './Seal';
import { markToken } from './sigils';
import { play, sound } from './sound';
import { Pin, usePicked, useSpaceClicks } from './spatial';
import { Tags } from './Tags';
import { Threat } from './Threat';
import { Welcome } from './Welcome';
import { World } from './world';
import './table.css';
import { fitPhone } from './phone';
import { PhoneNotice } from './PhoneNotice';

fitPhone();

/** The window's width that `n` wide hero cards of 275px or more need. Matches `--w` in table.css. */
const wideCardsNeed = (n: number) => 32 + 9 * (n - 1) + 275 * n;

export default function Table() {
  const f = useFacts();
  const [scene, setScene] = useState<Scene | null>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  // Which piece the full card is open for: picking another one closes it.
  const [moreFor, setMoreFor] = useState('');
  const [assign, setAssign] = useState(false);
  const seats = useSeats();
  const [held, setHeld] = useState<Carried | null>(null);
  const [omens, announce] = useAnnouncer();
  const [still, setStill] = useState(() => {
    const saved = localStorage.getItem('table-storm');
    return saved ? saved === 'off' : calm();
  });
  const [quiet, setQuiet] = useState(!sound.on);
  const [pictures, setPictures] = useState(pieces.pictures);
  useHeroPieces(pictures);
  const seated = f.session.playerBoards.length;
  // On a short window they have to fit between the threats and the skull.
  const need = wideCardsNeed(seated);
  const fits = useMedia(
    `(min-width: ${need}px) and (min-height: 760px), (min-width: ${need + 468}px)`,
  );
  const isWide = fits && seated > 0;
  // Wide cards stand taller.
  const foot = (isWide ? CARDS + 70 : CARDS) * panelScale();
  const [bare, setBare] = useState(false);
  const [arrived, setArrived] = useState(false);
  const camera = useCamera(scene, world, still);
  const { home, look, visit } = camera;
  const keep = useRef(false);
  const [chosen, unpick] = usePicked();
  const arrival = useGameStore((s) => s.arrival);
  // The app placed this one and picked it: it has its own card, and nobody asked for a menu.
  const spot = !chosen
    ? undefined
    : chosen.kind === 'adversary'
      ? (f.adversary?.location ?? undefined)
      : ['hero', 'foe'].includes(chosen.kind)
        ? f.board?.tokens[chosen.id]?.location
        : chosen.location;
  // Defeated or taken off: nothing is picked any more.
  const lost = !!chosen && !!f.board && !spot;
  useEffect(() => {
    if (lost) unpick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lost]);
  const picked =
    lost || (arrival && chosen?.location === arrival.location && chosen.kind !== 'hero')
      ? null
      : chosen;
  const pickedKey = picked ? `${picked.kind}|${picked.id}` : 'none';
  const more = moreFor === pickedKey;
  // Picking something else closes it for good.
  if (moreFor && !more) setMoreFor('');
  const setMore = (on: boolean) => setMoreFor(on ? pickedKey : '');
  const select = useSelectOnBoard();
  const { moveToken } = useBoardActions();

  const at = picked && spot ? spot : null;
  const mover = picked && at && ['hero', 'foe', 'adversary'].includes(picked.kind) ? picked : null;
  const fighter = f.session.playerBoards.find(
    (pb) => mover?.kind === 'hero' && pb.heroId === mover.id,
  );
  const against = (id: string | null, spaces: string[]) => {
    if (!id || !fighter || !spaces.length) return null;
    return { n: oddsAgainst(f, fighter, id, spaces), hero: heroName(fighter.heroId) };
  };
  const steps = useMemo(() => (mover && at ? neighborsOf(at) : []), [mover, at]);

  useEffect(() => {
    if (!arrival) return;
    look(arrival.location, 1.35, 0.5);
    // Clicking the table answers the card: what you clicked is what you get.
    let from = [0, 0];
    const down = (e: PointerEvent) => (from = [e.clientX, e.clientY]);
    const click = (e: MouseEvent) => {
      if (!(e.target instanceof HTMLCanvasElement)) return;
      if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 5) return;
      window.setTimeout(() => {
        keep.current = true;
        useGameStore.getState().dismissArrival();
      });
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('click', click, true);
      if (!keep.current) unpick();
      keep.current = false;
    };
    // Only an arrival, or its end, moves the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrival, look]);

  const go = useCallback(
    (kind: string, id: string, to: string) => {
      moveToken(id, to);
      select({ kind, id, location: to } as never);
    },
    [moveToken, select],
  );
  // The view goes along, or a few steps would lead under the panels.
  const step = (piece: { kind: string; id: string }, to: string) => {
    go(piece.kind, piece.id, to);
    look(to);
  };
  useSpaceClicks(scene, (location) => {
    if (!mover || !steps.includes(location)) return false;
    step(mover, location);
    return true;
  });
  const carrying = useMemo(
    () => ({
      // Its label follows the pointer; the table only cares which space it's over.
      carry: (now: Carried | null) =>
        setHeld((was) => (was && now && was.id === now.id && was.over === now.over ? was : now)),
      drop: (c: Carried) => go(c.kind, c.id, c.over!),
    }),
    [go],
  );
  useCarry(scene, carrying);

  // ── The world follows the game ─────────────────────────────────────────
  const near = f.buildings
    .filter((b) => !b.destroyed && b.skulls >= b.limit - 1)
    .map((b) => b.name);
  const gone = f.buildings.filter((b) => b.destroyed).map((b) => b.name);
  const dread = Math.min(
    1,
    ((f.month - 1) / 5) * 0.5 +
      near.length * 0.05 +
      gone.length * 0.08 +
      f.threats.reduce((n, t) => n + Math.max(0, statusStep(t.status) - 2) * 0.035, 0) +
      (f.left !== null && f.left <= 2 ? 0.12 : 0),
  );
  const mood = JSON.stringify({
    dread,
    near,
    gone,
    month: f.month,
    turn: f.turn,
    turns: Math.min(9, f.turns),
    glyphs: KINGDOMS.map((k) => f.glyphs[k].length),
  });
  useEffect(() => world?.setMood(JSON.parse(mood)), [world, mood]);
  useEffect(() => {
    if (!world) return;
    world.still = still;
    // Asking the system for less motion isn't asking for a plainer picture: the button is.
    world.setLight(still && localStorage.getItem('table-storm') === 'off');
  }, [world, still]);
  const standing = held ? null : at;
  useEffect(() => world?.light('picked', standing), [world, standing]);
  useEffect(() => world?.light('held', held?.over ?? null), [world, held?.over]);
  useOmens(
    f,
    announce,
    (sides) => {
      const k = sides[0];
      if (!k || !scene || !world) return;
      const a = KINGDOM_AZ[k];
      world.shock(
        { x: Math.sin(a) * scene.disc.radius * 0.2, z: Math.cos(a) * scene.disc.radius * 0.2 },
        0.8,
        true,
      );
      world.flash(0.8);
      // To each door a skull came out of.
      visit([...new Set(sides)].map((side) => scene.side(KINGDOM_AZ[side], 'door')));
    },
    look,
    (seals) => scene && visit(seals.map((s) => scene.side(KINGDOM_AZ[s.side], s.level))),
    () => scene && visit([{ ...scene.side(scene.shot().az, 'middle'), far: 0.95, el: 0.2 }]),
  );
  useEffect(() => {
    if (!sheet) scene?.setInset({ bottom: foot });
  }, [scene, foot, sheet]);
  // The 3D table may never come. The rest still works, so show it, and say so.
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (world) return;
    const t = window.setTimeout(() => setLate(true), 20000);
    return () => clearTimeout(t);
  }, [world]);
  // The controls' slow entrance is for the page's arrival only.
  const lit = !!world || late;
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!lit) return;
    const t = window.setTimeout(() => setSettled(true), 3600);
    return () => clearTimeout(t);
  }, [lit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // The market is a dialog too, but its keys are handled here.
      if (
        (e.target as HTMLElement).closest(
          'input, select, textarea, dialog, [role=dialog]:not(.market)',
        )
      )
        return;
      const plain = !e.metaKey && !e.ctrlKey && !e.altKey;
      if (e.key.toLowerCase() === 'k' && plain && !sheet)
        return buyer ? market.leave() : market.enter();
      if (buyer && e.key !== 'Escape') return;
      if (e.key === 'Escape') {
        if (document.querySelector('[popover]:popover-open')) return;
        if (buyer) market.leave();
        else if (sheet) close();
        else unpick();
      }
      if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey) camera.map();
      if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey) setBare((b) => !b);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  // ── A hero's tablet grows into their whole board ──────────────────────
  const morph = (next: string | null) => {
    const swap = () => flushSync(() => setSheet(next));
    play(next ? 'open' : 'close', 0.6);
    if (!document.startViewTransition || calm()) swap();
    else document.startViewTransition(swap);
  };
  const openHero = (id: string) => {
    if (market.buyer) market.leave();
    camera.stopTour();
    morph(id);
    const location = f.where(id);
    if (!location || !scene || !world) return;
    unpick();
    scene.setInset({ left: Math.min(860 * panelScale(), innerWidth * 0.62), bottom: 0 });
    const shot = scene.close(location, 0.62);
    if (shot) void scene.fly({ ...shot, el: 0.3 }, 1.7);
  };
  function close() {
    morph(null);
    scene?.setInset({ left: 0, bottom: foot });
    home(undefined, 1.4);
  }

  const market = useMarketVisit({
    f,
    scene: world ? scene : null,
    camera,
    picked,
    onOpen: () => {
      if (sheet) close();
      unpick();
    },
  });
  const { buyer, shopper } = market;

  const heroes = f.session.playerBoards;
  const open = heroes.find((pb) => pb.heroId === sheet);
  // Another game was loaded over the open board.
  const orphan = !!sheet && !open;
  useEffect(() => {
    if (!orphan) return;
    const t = setTimeout(close);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orphan]);
  const { advanceTurn, retreatTurn, dismissReminder } = useProgressActions();

  return (
    <div
      className={`table${bare ? ' is-bare' : ''}${lit ? ' is-lit' : ''}${open ? ' is-reading' : ''}${buyer && !open ? ' is-buying' : ''}${settled ? ' is-settled' : ''}${isWide ? ' has-wide' : ''}`}
      style={{ '--dread': dread } as CSSProperties}
    >
      <PhoneNotice />
      <StaleSessionDialog />
      <CompanionStart />
      <Palette onRun={(c) => look(c.at)} />
      <TowerBoardStage
        className="bare"
        // Always the 3D view: the classic screen keeps the layout chosen there.
        persist={false}
        tokenImage={(ref) =>
          ref.kind === 'hero' ? heroPiece(ref.id) : ref.kind === 'marker' ? markToken(ref.id) : null
        }
        onReady={(stage) => {
          stage.setDisplayMode('3d');
          const s = new Scene(stage);
          s.setInset({ bottom: CARDS * panelScale() });
          s.whenReady(() => {
            s.view.applyLightingConfig({
              scene: {
                background: 0x000000,
                exposure: 1.15,
                key: { intensity: 1.1 },
                hemisphere: { color: 0x9d8fc0, ground: 0x7a3420, intensity: 0.55 },
              },
            });
            const w = new World(s);
            s.onLand.add((p, kind, isNew) => {
              w.shock(p, isNew ? 0.4 : 0.16, kind !== 'hero');
              play('land', isNew ? 0.7 : 0.4);
            });
            s.cut({ ...s.home(-1.15), far: 1.75, el: 0.13 });
            setWorld(w);
            void s.fly({ ...s.home(0), ...HOME }, 4.2, 'power2.inOut').then(() => setArrived(true));
            const { month } = useGameStore.getState().session.progress;
            announce(`Month ${month}`);
          });
          setScene(s);
        }}
      />
      {/* Under the shade, so names at the edges dim with their pieces and don't cross the panels. */}
      {arrived && scene && !held && !open && !buyer && <TokenNames f={f} scene={scene} />}
      <div className="shade" aria-hidden="true" />

      {arrived && scene && !held && !open && !buyer && (
        <>
          <Tags f={f} scene={scene} quiet={!!picked} />
        </>
      )}
      {world && scene && picked && at && !held && !open && !buyer && (
        <>
          {mover?.kind === 'hero' ? null : mover ? (
            <Deeds
              f={f}
              kind={mover.kind}
              id={mover.id}
              at={at}
              more={more}
              onMore={() => setMore(!more)}
            />
          ) : (
            <Pin
              scene={scene}
              location={at}
              kind="building"
              lift={0.01}
              key={at}
              className="pin-wheel"
            >
              <Wheel f={f} at={at} onMore={() => setMore(!more)} />
            </Pin>
          )}
          {more && (
            <div className="aside">
              <Here f={f} location={at} picked={picked.id} onClose={() => setMore(false)} />
            </div>
          )}
        </>
      )}
      {held && <CarryLabel held={held} />}

      <Omens omens={omens} />

      <header className="when">
        <h1>
          Month {f.month} <small>of {f.months}</small>
        </h1>
        <p>
          Turn {f.turn}
          {heroes.length > 1 && `, ${heroName(activeHero(f.session)!)}`}
        </p>
        {!companionLink && (
          <span className="stepper">
            <button onClick={retreatTurn} aria-label="Back a turn">
              ‹
            </button>
            <button onClick={advanceTurn} aria-label="On a turn">
              ›
            </button>
          </span>
        )}
      </header>

      <div className="whisper" aria-live="polite">
        <div className="cards">
          <ArrivalNote />
          <LostMonumentNote />
        </div>
        {late && !world && (
          <p role="alert">
            The 3D table didn’t load. Your game is safe.
            <button onClick={() => location.reload()}>Try again</button>
          </p>
        )}
        {f.reminders.slice(0, 3).map((r) => (
          <p key={r.id} className={r.tone}>
            {r.text}
            <button onClick={() => dismissReminder(r.id)} aria-label="Dismiss">
              ✕
            </button>
          </p>
        ))}
      </div>

      <nav className="tools">
        <button
          aria-pressed={!quiet}
          onClick={() => {
            sound.on = quiet;
            localStorage.setItem('table-sound', quiet ? 'on' : 'off');
            setQuiet(!quiet);
          }}
          className="icon"
          aria-label="Sound"
          title={quiet ? 'Sound is off' : 'Sound is on'}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 9v6h4l5 4.5v-15L7 9z" fill="currentColor" />
            <path
              d={
                quiet ? 'M16 9l6 6m0-6l-6 6' : 'M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9.2 9.2 0 0 1 0 13'
              }
            />
          </svg>
        </button>
        <button
          aria-pressed={!still}
          onClick={() => {
            localStorage.setItem('table-storm', still ? 'on' : 'off');
            setStill(!still);
          }}
          className="icon"
          aria-label="Storm"
          title={`Storm effects are ${still ? 'off' : 'on'}. Off runs faster on a slower computer`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 16a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.4 1.2A4 4 0 0 1 18 16" />
            <path d="M13 10.5l-3.5 5.5h4L11 21.5" />
            {still && <path d="M3 3l18 18" />}
          </svg>
        </button>
        <button title="Look straight down (M)" disabled={!world} onClick={camera.map}>
          Map
        </button>
        <button popoverTarget="table-game">Game</button>
        <div popover="auto" id="table-game" className="pop">
          <SessionBar />
          <p className="shakes">
            <button
              aria-pressed={pictures}
              onClick={() => {
                pieces.pictures = !pictures;
                localStorage.setItem('table-heroes', pictures ? 'shields' : 'pictures');
                setPictures(!pictures);
              }}
              title="Show heroes as pictures. Off, or without a picture, they’re coloured shields"
            >
              Hero pictures
            </button>
            <button disabled={!world} onClick={() => scene!.shakeSkulls()}>
              Shake the skulls loose
            </button>
            <button disabled={!world} onClick={() => scene!.shakeTower()}>
              Shake the tower
            </button>
          </p>
          <TowerPanel />
          <GuildsSection />
          {companionLink ? <CompanionPanel /> : <BridgePanel />}
        </div>
      </nav>

      {heroes.length > 0 && !f.ended && <Stall f={f} seats={seats} onOpen={() => market.enter()} />}
      {shopper && !open && (
        <Market
          f={f}
          seats={seats}
          buyer={shopper}
          onBuyer={market.setBuyer}
          onOver={market.setOver}
          onClose={market.leave}
        />
      )}

      <aside className="threats" aria-label="Threats">
        {f.threats.map((t) => (
          <Threat
            key={t.level}
            t={t}
            odds={against(
              t.id,
              t.foes.map((x) => x.location),
            )}
            onFind={(id, location) => {
              select({ kind: 'foe', id, location });
              look(location);
            }}
          />
        ))}
        {f.session.config.adversary && (
          <button
            className="lord"
            disabled={!f.adversary?.location}
            onClick={() => {
              select({ kind: 'adversary', id: f.adversary!.id, location: f.adversary!.location! });
              look(f.adversary!.location!, 0.95, 0.32);
            }}
          >
            <img src={adversaryArt(f.session.config.adversary)} alt="" />
            <Against
              odds={against(
                f.session.config.adversary,
                f.adversary?.location ? [f.adversary.location] : [],
              )}
              name={adversaryName(f.session.config.adversary)}
            />
            <span>
              <strong>{adversaryName(f.session.config.adversary)}</strong>
              <small>{f.adversary?.location ?? 'not here yet'}</small>
            </span>
          </button>
        )}
      </aside>

      <footer style={{ '--n': heroes.length } as CSSProperties}>
        {heroes.length === 0 && companionLink && f.session.config.seed && (
          <ChooseHeroes key={f.session.meta.id} count={f.session.config.playerCount} />
        )}
        {heroes.length === 0 && !companionLink && <Welcome />}
        <div className="hand">
          {heroes.map((pb, i) =>
            pb.heroId === sheet ? (
              <span key={pb.heroId} className="tablet is-away" />
            ) : (
              <Tablet
                key={pb.heroId}
                pb={pb}
                f={f}
                lean={i - (heroes.length - 1) / 2}
                picked={buyer ? buyer === pb.heroId : picked?.id === pb.heroId}
                turn={heroes.length > 1 && !f.ended && activeHero(f.session) === pb.heroId}
                over={market.over === pb.heroId}
                onFind={() => {
                  if (buyer) return market.setBuyer(pb.heroId);
                  const location = f.where(pb.heroId);
                  if (!location) return;
                  select({ kind: 'hero', id: pb.heroId, location });
                  look(location);
                }}
                onOpen={() => openHero(pb.heroId)}
                deeds={
                  at && !buyer && !held && mover?.kind === 'hero' && mover.id === pb.heroId ? (
                    <HeroDeeds
                      f={f}
                      id={pb.heroId}
                      at={at}
                      more={more}
                      onMore={() => setMore(!more)}
                      onMarket={market.enter}
                    />
                  ) : null
                }
              />
            ),
          )}
        </div>
      </footer>

      <Seal
        f={f}
        scene={world ? scene : null}
        world={world}
        onHome={home}
        // Whatever comes of the drop takes the view. Nothing did: back to your view.
        onSettle={(to) => camera.settle(2300, to)}
        seat={camera.seat}
        onAssign={() => setAssign(true)}
      />
      {/* For a form opened from inside a menu or a card, which would clip it. */}
      <div id="dialogs" />
      {assign && <SkullAssignDialog onClose={() => setAssign(false)} />}
      {open && (
        <>
          <Beyond onClick={close} />
          <Codex pb={open} f={f} onClose={close} />
        </>
      )}
    </div>
  );
}
