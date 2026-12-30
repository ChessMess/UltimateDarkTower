/**
 * There are no panels to work the table with: you pick pieces up and put them down, hold
 * the skull until the tower takes it, and the world around the board shows how the game is going.
 */
// First, so that the table's own styles win over the shared ones.
import '@/app/App.css';
import './base.css';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as RPointerEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { neighborsOf } from 'ultimatedarktowerboard';
import { TowerBoardStage } from '@/lib/TowerBoardStage';
import { SkullAssignDialog } from '@/features/board/SkullAssignDialog';
import { nextFoeId } from '@/features/board/foeId';
import {
  adversaryName,
  foeLevelOf,
  foeName,
  heroName,
  KINGDOMS,
  LOCATIONS,
  statusForLevel,
} from '@/features/board/boardData';
import { ChooseHeroes } from '@/features/player-board/ChooseHeroes';
import { GuildsSection } from '@/features/player-board/GuildsSection';
import { PlayerBoardCard } from '@/features/player-board/PlayerBoardCard';
import { cardText, heroSheet } from '@/features/player-board/cardText';
import { NewGameWizard } from '@/features/session/NewGameWizard';
import { SessionBar } from '@/features/session/SessionBar';
import { StaleSessionDialog } from '@/features/session/StaleSessionDialog';
import { BridgePanel } from '@/features/tower/BridgePanel';
import {
  ArrivalNote,
  CompanionPanel,
  CompanionStart,
  LostMonumentNote,
} from '@/features/tower/CompanionPanel';
import { SupplyWarning, TowerPanel } from '@/features/tower/TowerPanel';
import {
  useBoardActions,
  usePlayerBoardAction,
  useProgressActions,
  useSelectOnBoard,
  useTowerActions,
} from '@/lib/hooks';
import { FOE_BY_ID, FOE_STATUSES } from '@/lib/udtData';
import { companionLink, useGameStore } from '@/state/gameStore';
import type { PlayerBoard } from '@/session';
import { adversaryArt, Corruption, foeArt, Glyph, Resource, SkullMeter, statusStep } from './bits';
import { useCarry, type Carried } from './carry';
import { isWaiting, putSkull, useFacts, type Facts } from './facts';
import { Here, occupants, Portrait } from './Here';
import { markerLabel, markerName } from '@/features/board/markers';
import { homeOf, useHomeColours } from './home';
import { bazaarOf, Market, Stall, useSeats } from './Market';
import { openPalette, Palette } from './Palette';
import { calm, KINGDOM_AZ, Scene, type Shot } from './scene';
import { markToken, Sigil, sigilToken } from './sigils';
import { play, sound } from './sound';
import { Pin, PlaceNames, usePicked, useSpaceClicks } from './spatial';
import { Tags } from './Tags';
import { World } from './world';
import './table.css';

interface Omen {
  key: number;
  text: string;
  sub?: string;
  harm?: boolean;
  /** Where on the screen, so the words don't cover what they are about. */
  place?: 'high' | 'low';
  ms: number;
}
type Announce = (
  text: string,
  sub?: string,
  harm?: boolean,
  place?: Omen['place'],
  then?: () => void,
  /** For a tour: how many stops the words stay up for. */
  stops?: number,
) => void;

/** How long the view rests at each stop of a tour. */
const STOP_MS = 1700;
const HOME = { far: 2.25, el: 0.62 };

export default function Table() {
  const f = useFacts();
  useHomeColours();
  const [scene, setScene] = useState<Scene | null>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  // Which piece the full card is open for: picking another one closes it.
  const [moreFor, setMoreFor] = useState('');
  const [assign, setAssign] = useState(false);
  /** Who is at the market, and the hero a card is held over. */
  const [buyer, setBuyer] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  /** From the first visit on, the controls come straight back: their slow entrance is for the page's arrival. */
  const [shopped, setShopped] = useState(false);
  const seats = useSeats();
  /** Your view before the market. */
  const beforeShop = useRef<Shot | null>(null);
  // While it's open the view stays put: what happens on the table is still announced.
  const shopping = useRef(false);
  const [held, setHeld] = useState<Carried | null>(null);
  const [omens, setOmens] = useState<Omen[]>([]);
  const [still, setStill] = useState(() => {
    const saved = localStorage.getItem('table-storm');
    return saved ? saved === 'off' : calm();
  });
  const [quiet, setQuiet] = useState(!sound.on);
  const [bare, setBare] = useState(false);
  const [arrived, setArrived] = useState(false);
  const tour = useRef<number[]>([]);
  const free = useRef(0);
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
  const steps = useMemo(() => (mover && at ? neighborsOf(at) : []), [mover, at]);

  const announce = useCallback<Announce>((text, sub, harm, place, then, stops = 1) => {
    const omen = {
      key: performance.now() + Math.random(),
      text: text.replaceAll("'", '’'),
      sub,
      harm,
      place,
      ms: Math.max(3600, stops * STOP_MS + 1100),
    };
    // One at a time, each long enough to read, so two things in one turn both get said.
    const wait = Math.max(0, free.current - performance.now());
    free.current = performance.now() + wait + (stops > 1 ? omen.ms - 300 : 2600);
    window.setTimeout(() => {
      setOmens([omen]);
      then?.();
    }, wait);
    window.setTimeout(() => setOmens((o) => o.filter((x) => x !== omen)), wait + omen.ms);
  }, []);
  const home = useCallback(
    (kingdom?: string, seconds = 1.6) =>
      !shopping.current &&
      scene &&
      world &&
      void scene.fly(
        { ...scene.home(kingdom ? KINGDOM_AZ[kingdom] : undefined), ...HOME },
        seconds,
      ),
    [scene, world],
  );
  /** Whether the last thing touched cut a tour short, which would have ended in your seat. */
  const cutShort = useRef(false);
  const stopTour = useCallback(() => {
    cutShort.current = tour.current.length > 0;
    tour.current.splice(0).forEach(clearTimeout);
  }, []);
  // From one thing worth seeing to the next, then back to your seat.
  const visit = useCallback(
    (stops: Shot[]) => {
      if (!scene || still || shopping.current) return;
      stopTour();
      stops.forEach((shot, i) =>
        tour.current.push(window.setTimeout(() => void scene.fly(shot, 1.1), i * STOP_MS)),
      );
      tour.current.push(
        window.setTimeout(
          () => {
            tour.current = [];
            home();
          },
          stops.length * STOP_MS + 900,
        ),
      );
    },
    [scene, still, home, stopTour],
  );
  const look = useCallback(
    (location?: string, far = 1.18, el = 0.46) => {
      const shot = location && world && scene?.close(location, far);
      if (!shot || shopping.current) return;
      stopTour();
      void scene!.fly({ ...shot, el }, 1.5);
    },
    [scene, world, stopTour],
  );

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
  useSpaceClicks(scene, (location) => {
    if (!mover || !steps.includes(location)) return false;
    go(mover.kind, mover.id, location);
    return true;
  });
  const carrying = useMemo(
    () => ({ carry: setHeld, drop: (c: Carried) => go(c.kind, c.id, c.over!) }),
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
  const offered = (held ? neighborsOf(held.from) : steps).join('|');
  useEffect(() => world?.offer(offered ? offered.split('|') : []), [world, offered]);
  useEffect(() => world?.hover(held?.over ?? null), [world, held?.over]);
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
  // Touching anything ends the tour: the view is yours.
  useEffect(() => {
    window.addEventListener('pointerdown', stopTour, true);
    window.addEventListener('wheel', stopTour, { capture: true, passive: true });
    return () => {
      stopTour();
      window.removeEventListener('pointerdown', stopTour, true);
      window.removeEventListener('wheel', stopTour, true);
    };
  }, [stopTour]);
  // The 3D table may never come. The rest still works, so show it, and say so.
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (world) return;
    const t = window.setTimeout(() => setLate(true), 15000);
    return () => clearTimeout(t);
  }, [world]);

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
      if (e.key.toLowerCase() === 'k' && plain && !sheet) return buyer ? leave() : shop();
      if (buyer && e.key !== 'Escape') return;
      if (e.key === 'Escape') {
        if (document.querySelector('[popover]:popover-open')) return;
        if (buyer) leave();
        else if (sheet) close();
        else unpick();
      }
      if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && scene && world) {
        stopTour();
        void scene.fly(scene.map(), 1.4);
      }
      if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey) setBare((b) => !b);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  // Left alone, the table turns slowly.
  useEffect(() => {
    if (!scene || !world || still) return;
    let idle = 0;
    const wake = () => (idle = 0);
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const;
    events.forEach((n) => window.addEventListener(n, wake, { passive: true }));
    const off = scene.onFrame((dt) => {
      idle += dt;
      if (idle < 25 || document.querySelector('dialog[open], .codex, .market')) return;
      const s = scene.shot();
      scene.cut({ ...s, az: s.az + dt * 0.025 * Math.min(1, (idle - 25) / 4) });
    });
    return () => {
      off();
      events.forEach((n) => window.removeEventListener(n, wake));
    };
  }, [scene, world, still]);

  // ── A hero's tablet grows into their whole board ──────────────────────
  const morph = (next: string | null) => {
    const swap = () => flushSync(() => setSheet(next));
    play(next ? 'open' : 'close', 0.6);
    if (!document.startViewTransition || calm()) swap();
    else document.startViewTransition(swap);
  };
  const openHero = (id: string) => {
    if (shopping.current) leave();
    stopTour();
    morph(id);
    const location = f.where(id);
    if (!location || !scene || !world) return;
    unpick();
    scene.setInset({ left: Math.min(860, innerWidth * 0.62), bottom: 0 });
    const shot = scene.close(location, 0.62);
    if (shot) void scene.fly({ ...shot, el: 0.3 }, 1.7);
  };
  function close() {
    morph(null);
    scene?.setInset({ left: 0, bottom: 96 });
    home(undefined, 1.4);
  }

  /** The view to come back to: where the camera is going, or your seat if a tour was cut short. */
  const seat = () =>
    cutShort.current || tour.current.length
      ? { ...scene!.home(), ...HOME }
      : (scene!.heading ?? scene!.shot());

  // ── The market ─────────────────────────────────────────────────────────
  const shop = (hero?: string) => {
    const boards = f.session.playerBoards;
    if (!boards.length || shopping.current) return;
    if (sheet) close();
    const who =
      hero ??
      boards.find((pb) => pb.heroId === picked?.id)?.heroId ??
      boards.find((pb) => bazaarOf(f, pb.heroId))?.heroId ??
      boards[0].heroId;
    // The 3D table may not have loaded: the market works without it.
    beforeShop.current = scene && world ? (picked ? { ...scene.home(), ...HOME } : seat()) : null;
    stopTour();
    unpick();
    // Behind the cards stands a bazaar: theirs, or the nearest to their home.
    const home = boards.find((pb) => pb.heroId === who)!.homeKingdom;
    const stands = f.buildings.filter((b) => b.type === 'Bazaar' && !b.destroyed);
    const place = bazaarOf(f, who) ?? stands.find((b) => b.kingdom === home) ?? stands[0];
    const shot = place && world && scene?.close(place.name, 0.8);
    if (shot) void scene!.fly({ ...shot, el: 0.24 }, 1.3);
    shopping.current = true;
    setBuyer(who);
    setShopped(true);
    play('open', 0.6);
  };
  const leave = () => {
    shopping.current = false;
    setBuyer(null);
    setOver(null);
    play('close', 0.5);
    if (scene && beforeShop.current) void scene.fly(beforeShop.current, 1.2);
  };
  useEffect(() => {
    const open = () => shop();
    window.addEventListener('table:market', open);
    return () => window.removeEventListener('table:market', open);
  });

  const heroes = f.session.playerBoards;
  // Another game was loaded behind the open market.
  const shopper = heroes.some((pb) => pb.heroId === buyer) ? buyer : null;
  const evicted = !!buyer && !shopper;
  useEffect(() => {
    if (evicted) setTimeout(leave);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evicted]);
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
  const remain = (f.months - f.month) * f.turns + f.turns - f.turn + 1;

  return (
    <div
      className={`proto three${bare ? ' is-bare' : ''}${world || late ? ' is-lit' : ''}${open ? ' is-reading' : ''}${buyer && !open ? ' is-buying' : ''}${shopped ? ' has-shopped' : ''}`}
      style={{ '--dread': dread } as CSSProperties}
    >
      <StaleSessionDialog />
      <CompanionStart />
      <Palette onRun={(c) => look(c.at)} />
      <TowerBoardStage
        className="bare"
        // Always the 3D view: the classic screen keeps the layout chosen there.
        persist={false}
        tokenImage={(ref) =>
          ref.kind === 'hero'
            ? sigilToken(ref.id, homeOf(ref.id))
            : ref.kind === 'marker'
              ? markToken(ref.id)
              : null
        }
        onReady={(stage) => {
          stage.setDisplayMode('3d');
          const s = new Scene(stage);
          s.setInset({ bottom: 96 });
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
      <div className="shade" aria-hidden="true" />

      {arrived && scene && !held && !open && !buyer && (
        <>
          <Tags f={f} scene={scene} all={false} quiet={!!picked} />
          <TokenNames f={f} scene={scene} />
        </>
      )}
      {world && scene && picked && at && !held && !open && !buyer && (
        <>
          {mover && (
            <PlaceNames
              key={at}
              scene={scene}
              names={steps}
              onPick={(l) => go(mover.kind, mover.id, l)}
            />
          )}
          {mover ? (
            <Deeds
              f={f}
              kind={mover.kind}
              id={mover.id}
              at={at}
              more={more}
              onMore={() => setMore(!more)}
              onBoard={openHero}
              onMarket={shop}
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
        <h1>Month {f.month}</h1>
        <p>
          Turn {f.turn}. {companionLink ? '' : <>{remain} remain.</>}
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
        <button className="ask" onClick={openPalette}>
          Say what happened <kbd>/</kbd>
        </button>
        <button
          aria-pressed={!quiet}
          onClick={() => {
            sound.on = quiet;
            localStorage.setItem('table-sound', quiet ? 'on' : 'off');
            setQuiet(!quiet);
          }}
        >
          Sound
        </button>
        <button
          aria-pressed={!still}
          onClick={() => {
            localStorage.setItem('table-storm', still ? 'on' : 'off');
            setStill(!still);
          }}
          title="The storm, embers and drift. Off runs faster on a slower computer"
        >
          Storm
        </button>
        <button
          title="Look straight down (M)"
          disabled={!world}
          onClick={() => void scene!.fly(scene!.map(), 1.4)}
        >
          Map
        </button>
        <button popoverTarget="three-game">Game</button>
        <div popover="auto" id="three-game" className="pop">
          <SessionBar />
          <p className="shakes">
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

      {heroes.length > 0 && <Stall f={f} seats={seats} onOpen={() => shop()} />}
      {shopper && !open && (
        <Market
          f={f}
          seats={seats}
          buyer={shopper}
          onBuyer={setBuyer}
          onOver={setOver}
          onClose={leave}
        />
      )}

      <aside className="threats" aria-label="Threats">
        {f.threats.map((t) => (
          <Threat
            key={t.level}
            t={t}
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
            <span>
              <strong>{adversaryName(f.session.config.adversary)}</strong>
              <small>{f.adversary?.location ?? 'not here yet'}</small>
            </span>
          </button>
        )}
      </aside>

      <footer>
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
                over={over === pb.heroId}
                onFind={() => {
                  if (buyer) return setBuyer(pb.heroId);
                  const location = f.where(pb.heroId);
                  if (!location) return;
                  select({ kind: 'hero', id: pb.heroId, location });
                  look(location);
                }}
                onOpen={() => openHero(pb.heroId)}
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
        onSettle={() =>
          // Whatever comes of the drop takes the view. Nothing did: back to your seat.
          tour.current.push(
            window.setTimeout(() => {
              tour.current = [];
              home();
            }, 2300),
          )
        }
        seat={seat}
        onAssign={() => setAssign(true)}
      />
      {assign && <SkullAssignDialog onClose={() => setAssign(false)} />}
      {open && <Codex pb={open} f={f} onClose={close} />}
    </div>
  );
}

// ── What just happened, in letters you can't miss ──────────────────────────
function useOmens(
  f: Facts,
  announce: Announce,
  onSkulls: (sides: string[]) => void,
  look: (l?: string, far?: number, el?: number) => void,
  onSeals: (seals: Facts['brokenSeals']) => void,
  onDrums: () => void,
) {
  const meta = useGameStore((s) => s.boardState?.meta);
  // By kind: each list grows at its end.
  const sides: Record<string, string[]> = {
    plain: (meta?.skullsFrom as string[]) ?? [],
    doom: (meta?.doomFrom as string[]) ?? [],
    ...(meta?.powerFrom as Record<string, string[]>),
  };
  // A reset, or an earlier save of the same game, is also a fresh start.
  const opened = useGameStore((s) => s.gamesOpened);
  const now = {
    game: opened,
    month: f.month,
    fallen: f.buildings.filter((b) => b.destroyed).map((b) => b.name),
    seals: f.brokenSeals.map((s) => `${s.level} ${s.side}`),
    drums: f.drumPositions.join(),
    glyphs: KINGDOMS.flatMap((k) => f.glyphs[k].map((g) => `${g} costs the ${k} 1 spirit`)),
    pending: f.pending.reduce((n, p) => n + p.n, 0),
    sides,
    lord: f.adversary?.location,
    foes: f.threats.map((t) => statusStep(t.status)),
    corrupt: Object.fromEntries(
      f.session.playerBoards.map((pb) => [pb.heroId, pb.corruptions.length]),
    ),
    ready: !!f.board,
  };
  // Most drops have an outcome you can see. A skull that comes to rest inside says so.
  const dropped = useRef({ game: now.game, n: f.skullDropCount });
  // Counts up only, so one that fell and was placed at once still shows.
  const collected = () => useGameStore.getState().boardState?.meta?.skullsCollected ?? 0;
  useEffect(() => {
    const { game, n } = dropped.current;
    const more = game === now.game && f.skullDropCount === n + 1;
    dropped.current = { game: now.game, n: f.skullDropCount };
    // Collected by hand, it may well be lying on the board.
    if (!more || useGameStore.getState().collectMode !== 'auto') return;
    const before = collected();
    const t = window.setTimeout(
      () => collected() === before && announce('The tower keeps it', undefined, false, 'high'),
      4200,
    );
    return () => clearTimeout(t);
    // Only a drop starts the wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.skullDropCount, now.game]);
  const was = useRef(now);
  const key = JSON.stringify(now);
  useEffect(() => {
    const old = was.current;
    was.current = now;
    if (!old.ready || old.game !== now.game) return;
    const cost = now.glyphs.filter((g) => !old.glyphs.includes(g));
    const costs = cost.length ? `${cost.join('. ')}.` : '';
    const broke = f.brokenSeals.filter((s) => !old.seals.includes(`${s.level} ${s.side}`));
    if (now.pending > old.pending) {
      const from = Object.entries(now.sides).flatMap(([kind, all]) =>
        all.slice(old.sides[kind]?.length ?? 0),
      );
      const n = now.pending - old.pending;
      announce(
        n > 1 ? `${n} skulls fall` : 'A skull falls',
        from.length ? `In the ${[...new Set(from)].join(' and the ')}.` : undefined,
        true,
        'high',
        () => {
          play('drop', 0.6);
          onSkulls(from);
        },
        new Set(from).size,
      );
    }
    if (broke.length)
      announce(
        broke.length > 1 ? `${broke.length} seals break` : 'A seal breaks',
        costs || `${broke.map((s) => `${s.level} ${s.side}`).join(', ')}. No glyph behind.`,
        !!costs,
        'low',
        () => {
          play('seal', 0.6);
          onSeals(broke);
        },
        broke.length,
      );
    if (now.drums !== old.drums)
      announce(
        'The tower turns',
        costs || (now.glyphs.length ? 'No new glyph shows.' : 'No glyph shows.'),
        !!costs,
        'low',
        onDrums,
      );
    for (const fell of now.fallen.filter((n) => !old.fallen.includes(n))) {
      // No hero calls a dormant kingdom home, so nobody pays for its buildings.
      const home = f.buildings.find((b) => b.name === fell)!.kingdom;
      const payer = f.session.playerBoards.find((pb) => pb.homeKingdom === home);
      const cost = payer && `${heroName(payer.heroId)} gains a corruption.`;
      announce(`${fell} has fallen`, cost, true, 'high', () => {
        play('fall', 0.5);
        look(fell, 1.1, 0.4);
      });
    }
    for (const [hero, n] of Object.entries(now.corrupt))
      if (n > (old.corrupt[hero] ?? 0))
        announce(`${heroName(hero)} is corrupted`, undefined, true, undefined, () =>
          play('worse', 0.5),
        );
    if (now.lord && !old.lord)
      announce(adversaryName(f.adversary!.id), `Is at ${now.lord}.`, true, 'high', () => {
        play('worse', 0.6);
        look(now.lord, 0.95, 0.3);
      });
    for (const [i, t] of f.threats.entries()) {
      if (now.foes[i] <= old.foes[i]) continue;
      announce(
        `${t.name} grow${t.name.endsWith('s') ? '' : 's'} ${t.status}`,
        undefined,
        true,
        undefined,
        () => play('worse', 0.5),
      );
    }
    if (now.month > old.month)
      announce(`Month ${now.month}`, undefined, false, undefined, () => play('month', 0.6));
    // Everything compared is in the key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

function Omens({ omens }: { omens: Omen[] }) {
  return (
    <div className="omens" aria-live="assertive">
      {omens.map((o) => (
        <div
          key={o.key}
          style={{ '--ms': `${o.ms}ms` } as CSSProperties}
          className={`omen${o.harm ? ' harm' : ''}${o.place ? ` ${o.place}` : ''}`}
        >
          <strong>{o.text}</strong>
          {o.sub && <em>{o.sub}</em>}
        </div>
      ))}
    </div>
  );
}

/** What each token on the board is, in letters that stay sharp at any distance. */
function TokenNames({ f, scene }: { f: Facts; scene: Scene }) {
  // Those on one space share a label, a line each.
  const names: Record<string, string[]> = {};
  for (const t of Object.values(f.board?.tokens ?? {}))
    if (t.typeId === 'marker' && t.location)
      (names[t.location] ??= []).push(markerLabel(t.art ?? t.id) ?? markerName(t.art ?? t.id));
  return Object.entries(names).map(([location, all]) => (
    <Pin key={location} scene={scene} location={location} kind="marker" lift={-0.012}>
      <span className="token-name">{all.join('\n')}</span>
    </Pin>
  ));
}

function CarryLabel({ held }: { held: Carried }) {
  const near = held.over && neighborsOf(held.from).includes(held.over);
  return (
    <div
      className={`carry${near ? ' near' : ''}`}
      style={{ transform: `translate(${held.x}px, ${held.y}px)` }}
    >
      <strong>{held.over ?? 'Off the board'}</strong>
      {held.over && (
        <small>
          {held.over === held.from ? 'put it back' : near ? 'next door' : 'further than one space'}
        </small>
      )}
    </div>
  );
}

// ── What the piece in your hand can do ─────────────────────────────────────
function Deeds({
  f,
  kind,
  id,
  at,
  more,
  onMore,
  onBoard,
  onMarket,
}: {
  f: Facts;
  kind: string;
  id: string;
  at: string;
  more: boolean;
  onMore(): void;
  onBoard(id: string): void;
  onMarket(id: string): void;
}) {
  const a = useBoardActions();
  const who = occupants(f, at).find((o) => o.id === id);
  if (!who) return null;
  const building = f.buildings.find((b) => b.name === at);
  const level = kind === 'foe' ? foeLevelOf(who.art) : undefined;
  const status = level && f.board ? statusForLevel(f.board, level) : null;
  const land = LOCATIONS.find((l) => l.name === at);
  return (
    <section className={`deeds k-${land?.kingdom}`} aria-label={who.name}>
      <Portrait o={who} f={f} size={54} />
      <span className="name">
        <strong>{who.name}</strong>
        <small>
          {at}
          {building ? `, ${building.type}` : ''}
          {level ? `, level ${level}` : ''}
        </small>
      </span>
      {level && (
        <span className="dial" role="group" aria-label={`Every ${who.name}’s status`}>
          {FOE_STATUSES.map((s) => (
            <button
              key={s}
              className={`stat-${s}`}
              aria-pressed={s === status}
              onClick={() => a.setLevelStatus(level, s)}
            >
              {s}
            </button>
          ))}
        </span>
      )}
      {kind === 'hero' && (
        <>
          {building &&
            building.skulls > 0 &&
            building.kinds.map((k) => (
              <button key={k} className="verd" onClick={() => a.removeSkull(at, 1, k)}>
                Cleanse {k === 'plain' ? <SkullMeter b={building} /> : k}
              </button>
            ))}
          {bazaarOf(f, id) && (
            <button className="gild" onClick={() => onMarket(id)}>
              Market
            </button>
          )}
          <button onClick={() => onBoard(id)}>Open board</button>
        </>
      )}
      {level && (
        <button className="verd" onClick={() => a.removeFoe(id)}>
          Defeated
        </button>
      )}
      <button aria-expanded={more} onClick={onMore}>
        More…
      </button>
    </section>
  );
}

// ── Around a space ─────────────────────────────────────────────────────────
interface Petal {
  key: string;
  label: string;
  run(): void;
  body: React.ReactNode;
  className?: string;
}
function Wheel({ f, at, onMore }: { f: Facts; at: string; onMore(): void }) {
  const a = useBoardActions();
  const s = useGameStore.getState();
  const board = f.board!;
  const building = f.buildings.find((b) => b.name === at);
  const land = LOCATIONS.find((l) => l.name === at);
  const { config } = f.session;
  const petals: Petal[] = [];
  if (building && !building.destroyed)
    for (const k of building.kinds)
      petals.push({
        key: `less-${k}`,
        label: `Take a ${k === 'plain' ? '' : `${k} `}skull off`,
        className: 'verd',
        body: '−',
        run: () => a.removeSkull(at, 1, k),
      });
  for (const x of Object.values(config.foes).filter(Boolean) as string[])
    petals.push({
      key: x,
      label: `New ${foeName(x)}`,
      className: `face stat-${statusForLevel(board, FOE_BY_ID[x].level)}`,
      body: (
        <>
          <img src={foeArt(x)} alt="" />
          <span>{foeName(x)}</span>
        </>
      ),
      run: () =>
        s.placeFoe(nextFoeId(board.tokens, x), x, at, statusForLevel(board, FOE_BY_ID[x].level)),
    });
  if (building && !building.destroyed)
    for (const { kind } of f.pending.length ? f.pending : [{ kind: undefined }])
      petals.push({
        key: `more-${kind}`,
        label: kind
          ? `Put the fallen ${kind === 'plain' ? '' : `${kind} `}skull on`
          : 'Put a skull on',
        className: 'harm',
        body: '+',
        run: () => putSkull(at, kind),
      });
  const guests = config.heroes.filter((h) => f.where(h.heroId) !== at);
  const from = petals.length > 4 ? -176 : -146;
  return (
    <div className={`wheel k-${land?.kingdom}`} role="group" aria-label={at}>
      <svg className="halo" viewBox="-100 -100 200 200" aria-hidden="true">
        <circle r="62" />
        <circle r="70" className="dash" />
      </svg>
      {petals.map((p, i) => {
        const angle =
          ((from + ((-180 - 2 * from) * i) / Math.max(1, petals.length - 1)) * Math.PI) / 180;
        return (
          <button
            key={p.key}
            className={`petal ${p.className ?? ''}`}
            style={
              {
                '--x': `${Math.cos(angle) * 104}px`,
                '--y': `${Math.sin(angle) * 104}px`,
                '--i': i,
              } as CSSProperties
            }
            aria-label={p.label}
            title={p.label}
            onClick={p.run}
          >
            {p.body}
          </button>
        );
      })}
      <div className="plate">
        <strong>{at}</strong>
        <small>
          {land?.kingdom}
          {building ? `, ${building.type}${building.destroyed ? ', destroyed' : ''}` : ''}
        </small>
        <span className="low">
          {guests.map((h) => (
            <button
              key={h.heroId}
              className="petal-low face"
              aria-label={`${heroName(h.heroId)} comes here`}
              title={`${heroName(h.heroId)} comes here`}
              onClick={() => s.placeHero(h.heroId, at)}
            >
              <Sigil hero={h.heroId} kingdom={h.homeKingdom} size={36} />
            </button>
          ))}
          <button className="petal-low" onClick={onMore}>
            More…
          </button>
        </span>
      </div>
    </div>
  );
}

// ── Threats ────────────────────────────────────────────────────────────────
function Threat({
  t,
  onFind,
}: {
  t: Facts['threats'][number];
  onFind(id: string, location: string): void;
}) {
  const { setLevelStatus } = useBoardActions();
  const next = useRef(0);
  const step = statusStep(t.status);
  return (
    <div className={`threat stat-${t.status}`}>
      <button
        className="face"
        disabled={!t.foes.length}
        title={t.foes.length ? `Find ${t.name}` : `${t.name}: none on the board`}
        onClick={() => {
          const foe = t.foes[next.current++ % t.foes.length];
          onFind(foe.id, foe.location);
        }}
      >
        <svg viewBox="-50 -50 100 100" aria-hidden="true">
          {FOE_STATUSES.map((s, i) => (
            <path
              key={s}
              className={i <= step ? 'on' : ''}
              pathLength="1"
              d={arc(46, 140 + i * 53, 140 + i * 53 + 46)}
            />
          ))}
        </svg>
        {t.id && <img src={foeArt(t.id)} alt="" />}
        <b>{t.foes.length}</b>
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
function arc(r: number, a: number, b: number) {
  const p = (d: number) =>
    `${(Math.cos((d * Math.PI) / 180) * r).toFixed(2)} ${(Math.sin((d * Math.PI) / 180) * r).toFixed(2)}`;
  return `M${p(a)}A${r} ${r} 0 0 1 ${p(b)}`;
}

// ── The heroes' tablets ────────────────────────────────────────────────────
/** Cracks that spread through the stone with each corruption. */
const CRACKS = [
  'M0 34 26 42 44 30 70 48 96 41',
  'M236 18 206 34 190 26 168 50 172 78 150 96',
  'M120 190 128 158 112 138 134 116 124 92',
];

function tilt(e: RPointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--px', String((e.clientX - r.x) / r.width));
  el.style.setProperty('--py', String((e.clientY - r.y) / r.height));
}
/** An empty table: where a first visit starts. */
function Welcome() {
  const [setup, setSetup] = useState(false);
  return (
    <section className="panel welcome">
      <h2>The table is ready</h2>
      <p>Choose your heroes and foes. A game you exported opens from the Game menu.</p>
      <button onClick={() => setSetup(true)}>New game</button>
      {setup && <NewGameWizard onClose={() => setSetup(false)} />}
    </section>
  );
}

const ITEMS = [
  ['gear', 'Gear', 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6Z'],
  ['potions', 'Potions', 'M9 3h6M10 3v6c-4 2-6 4-6 7 0 4 3 5 8 5s8-1 8-5c0-3-2-5-6-7V3'],
  ['treasures', 'Treasures', 'M7 4h10l4 6-9 11L3 10ZM3 10h18'],
] as const;
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** Everything a hero holds, and what it does. */
function Carrying({ pb }: { pb: PlayerBoard }) {
  const groups = [
    ...ITEMS,
    ['questItems', 'Quest items', ''],
    ['companions', 'Companions', ''],
    ['spells', 'Prepared spells', ''],
  ] as const;
  return (
    <div className="carrying">
      {groups.map(([list, label, d], n) => {
        const cards = pb[list] ?? [];
        // The first three are always asked about, so an empty one says so.
        if (!cards.length && n >= ITEMS.length) return null;
        return (
          <section key={list}>
            <h3>
              {d && <Icon d={d} />} {label}
            </h3>
            {cards.length ? (
              <ul>
                {cards.map((c, i) => (
                  <li key={`${c}-${i}`}>
                    <strong>{c}</strong> <span>{cardText(list, c)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>None</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** How much a hero holds. Pressed, it says what. */
function Kit({ pb }: { pb: PlayerBoard }) {
  const id = `kit-${pb.heroId}`;
  const said = ITEMS.map(([list, label]) => `${label}: ${pb[list].join(', ') || 'none'}`);
  return (
    <button
      className="kit"
      popoverTarget={id}
      title={said.join('\n')}
      aria-label={`What ${heroName(pb.heroId)} carries. ${said.join('. ')}`}
      onClick={(e) => {
        e.stopPropagation();
        const card = e.currentTarget.closest('.tablet')!.getBoundingClientRect();
        document
          .getElementById(id)!
          .style.setProperty('--at', `${Math.round(card.x + card.width / 2)}px`);
      }}
    >
      {ITEMS.map(([list, , d]) => (
        <span className={`held${pb[list].length ? '' : ' is-none'}`} key={list}>
          <Icon d={d} />
          {pb[list].length}
        </span>
      ))}
      <span className="held all">
        <Icon d="M8 8V6a4 4 0 0 1 8 0v2M5 8h14l1 13H4Z" />
        {ITEMS.reduce((n, [list]) => n + pb[list].length, 0)}
      </span>
    </button>
  );
}

function Tablet({
  pb,
  f,
  lean,
  picked,
  over,
  onFind,
  onOpen,
}: {
  pb: PlayerBoard;
  f: Facts;
  lean: number;
  picked: boolean;
  /** A card is held over them. */
  over: boolean;
  onFind(): void;
  onOpen(): void;
}) {
  const sheet = heroSheet(pb.heroId, pb.homeKingdom);
  const glyphs = f.glyphs[pb.homeKingdom];
  return (
    <article
      className={`tablet k-${pb.homeKingdom}${picked ? ' is-picked' : ''}${over ? ' is-over' : ''}`}
      data-hero={pb.heroId}
      style={{ '--lean': lean, viewTransitionName: `hero-${pb.heroId}` } as CSSProperties}
      onPointerMove={tilt}
    >
      <div className="slab">
        <svg className="cracks" viewBox="0 0 236 190" preserveAspectRatio="none" aria-hidden="true">
          {CRACKS.slice(0, pb.corruptions.length).map((d) => (
            <path key={d} d={d} />
          ))}
        </svg>
        {/* The whole top finds the hero, marks and all; from the keyboard, the name does. */}
        <div className="who" onClick={onFind}>
          <Sigil hero={pb.heroId} kingdom={pb.homeKingdom} size={50} />
          <span>
            <button className="find" title={`Find ${heroName(pb.heroId)}`}>
              <strong>{heroName(pb.heroId)}</strong>
            </button>
            <span className="marks">
              <Corruption pb={pb} />
              {glyphs.map((g) => (
                <Glyph key={g} name={g} />
              ))}
              <Kit pb={pb} />
            </span>
          </span>
        </div>
        <div className="hold">
          <Resource pb={pb} name="warriors" label="warriors" />
          <Resource pb={pb} name="spirit" label="spirit" />
        </div>
        <div className="foot">
          <small>{f.where(pb.heroId) ?? 'not on the board'}</small>
          <button
            className="board"
            onClick={onOpen}
            aria-label={`Open ${heroName(pb.heroId)}’s board`}
          >
            Board
          </button>
        </div>
        <p className="banner">{sheet.bannerAction}</p>
      </div>
      <div
        popover="auto"
        id={`kit-${pb.heroId}`}
        className="pop kit-list"
        role="group"
        aria-label={`What ${heroName(pb.heroId)} carries`}
      >
        <Carrying pb={pb} />
      </div>
    </article>
  );
}

function Codex({ pb, f, onClose }: { pb: PlayerBoard; f: Facts; onClose(): void }) {
  const update = usePlayerBoardAction();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <section
      ref={ref}
      tabIndex={-1}
      className={`codex k-${pb.homeKingdom}`}
      aria-label={`${heroName(pb.heroId)}’s board`}
      style={{ viewTransitionName: `hero-${pb.heroId}` } as CSSProperties}
    >
      <header>
        <Sigil hero={pb.heroId} kingdom={pb.homeKingdom} size={96} />
        <div>
          <h2>{heroName(pb.heroId)}</h2>
          <p>
            Of the {pb.homeKingdom}, at {f.where(pb.heroId) ?? 'no place yet'}
          </p>
        </div>
        <button onClick={onClose}>
          Back to the table <kbd>Esc</kbd>
        </button>
      </header>
      <h3 className="carrying-title">Carrying</h3>
      <Carrying pb={pb} />
      <PlayerBoardCard key={pb.heroId} pb={pb} update={(fn) => update(pb.heroId, fn)} />
    </section>
  );
}

// ── The skull ──────────────────────────────────────────────────────────────
const HOLD_MS = 800;
function Seal({
  f,
  scene,
  world,
  onHome,
  onSettle,
  seat,
  onAssign,
}: {
  f: Facts;
  scene: Scene | null;
  world: World | null;
  onHome(k?: string): void;
  onSettle(): void;
  /** The view to come back to. */
  seat(): Shot;
  onAssign(): void;
}) {
  const { dropSkull } = useTowerActions();
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef(0);
  const compass = useRef<HTMLDivElement>(null);
  /** Your view before the hold. */
  const before = useRef<Shot | null>(null);
  const goBack = () => {
    if (scene && before.current) void scene.fly(before.current, 0.7);
  };
  useEffect(
    () =>
      scene?.onFrame(() => compass.current?.style.setProperty('--turn', `${scene.shot().az}rad`)),
    [scene],
  );

  const release = () => {
    setHolding(false);
    world?.hush(false);
    // The app may have stopped taking skulls while this was held.
    if (isWaiting()) return goBack();
    dropSkull();
    world?.shock({ x: 0, z: 0 }, 1.05, true);
    world?.flash(1);
    play('drop', 0.8);
    navigator.vibrate?.(60);
    if (scene) onSettle();
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  // Then the count is back: how many are left matters more.
  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(false), 2500);
    return () => clearTimeout(t);
  }, [hint]);
  const start = () => {
    if (f.waiting || holding) return;
    setHint(false);
    setHolding(true);
    play('hold', 0.35);
    world?.hush(true);
    if (scene) {
      before.current = seat();
      const s = scene.home();
      s.target.y += scene.disc.radius * 0.44;
      void scene.fly({ ...s, far: 0.82, el: 0.66 }, HOLD_MS / 1000 + 0.25, 'power2.inOut');
    }
    timer.current = window.setTimeout(release, HOLD_MS);
  };
  const stop = () => {
    if (!holding) return;
    clearTimeout(timer.current);
    setHolding(false);
    world?.hush(false);
    setHint(true);
    goBack();
  };
  const few = f.left !== null && f.left <= 2;
  const fell = f.pending
    .map((p) => `${p.n} ${p.kind === 'plain' ? '' : `${p.kind} `}skull${p.n > 1 ? 's' : ''}`)
    .join(', ');
  return (
    <div className={`seal${holding ? ' is-holding' : ''}`}>
      <div className="notes">
        <SupplyWarning left={f.left} />
        {fell && (
          <p className="fell">
            <strong>{fell}</strong> to place. Click a building’s <b>+</b>
            {f.pending.some((p) => p.kind === 'plain') && (
              <button onClick={onAssign}>Place all…</button>
            )}
          </p>
        )}
      </div>
      <div className="compass3" ref={compass}>
        {KINGDOMS.map((k) => (
          <button
            key={k}
            className={`k-${k}`}
            onClick={() => onHome(k)}
            aria-label={`Sit at the ${k}`}
            title={`Sit at the ${k}`}
          >
            {k[0].toUpperCase()}
          </button>
        ))}
      </div>
      <button
        className="skull"
        disabled={f.waiting}
        aria-label={f.waiting ? 'Your app isn’t taking a skull now' : 'Drop a skull'}
        onPointerDown={(e) => {
          if (e.button) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start();
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        // A key held down repeats its click, and each would drop another.
        onKeyDown={(e) => e.repeat && e.preventDefault()}
        // A keyboard or a screen reader presses once.
        onClick={(e) => e.detail === 0 && !holding && release()}
        onContextMenu={(e) => e.preventDefault()}
      >
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <path d="M32 7c-13 0-21 9-21 20 0 7 3 11 6 14 2 2 2 4 2 7 0 2 1 3 3 3h20c2 0 3-1 3-3 0-3 0-5 2-7 3-3 6-7 6-14C53 16 45 7 32 7Z" />
          <path
            className="hole"
            d="M17 28c0-4 4-6 8-5 3 1 5 4 4 8-1 3-4 4-7 4-4 0-5-3-5-7ZM47 28c0-4-4-6-8-5-3 1-5 4-4 8 1 3 4 4 7 4 4 0 5-3 5-7ZM32 35l3 6h-6ZM26 45v7M32 46v7M38 45v7"
          />
        </svg>
      </button>
      <p className={`count3${few ? ' is-near' : ''}`} role="status">
        {f.waiting
          ? 'Your app isn’t ready'
          : hint
            ? 'Hold it down'
            : `${f.left ?? 0} skull${f.left === 1 ? '' : 's'} left`}
      </p>
    </div>
  );
}
