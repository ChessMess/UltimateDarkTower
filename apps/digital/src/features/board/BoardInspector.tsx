/**
 * Token inspector (PRD-02 FR-02.9). Reflects whatever token is selected on the board (clicked
 * in 2D or 3D, via the stage's selection store) and offers the actions for that kind: foes get
 * status / move / remove, heroes move / remove, the adversary moves / clears, buildings add or
 * remove skulls (destroyed badge included), and markers can be removed. UTDD enforces nothing.
 */
import { useState } from 'react';
import { FOE_STATUSES } from '@/lib/udtData';
import type { BoardState, FoeStatus, TokenSelection } from 'ultimatedarktowerboard';
import {
  adversaryOf,
  buildingAt,
  markersAt,
  monumentAt,
  neighborsOf,
  skullsAt,
} from 'ultimatedarktowerboard';
import {
  useBoardActions,
  useBoardSelection,
  useBoardState,
  usePickOnBoard,
  useSelectOnBoard,
  useSession,
  useSkullBag,
} from '@/lib/hooks';
import { monumentText } from '@/features/player-board/cardText';
import { companionLink } from '@/state/gameStore';
import {
  COLOSSUS,
  colossusFits,
  foundationAt,
  foundationId,
  foundationOf,
  OFFERINGS,
  offeringsFor,
} from '@/lib/monuments';
import { POWER_EFFECTS } from '@/lib/powerSkulls';
import { doomAt, guildAt, POWER_SKULLS, powerAt } from '@/session';
import { skullLimit, skullsOf } from '@/sources/ManualBoardSource';
import {
  adversaryName,
  foeLevelOf,
  foeName,
  heroName,
  levelLabel,
  statusForLevel,
  LOCATIONS,
} from './boardData';
import { LocationSelect } from './LocationSelect';
import { markerName } from './markers';

type BoardActions = ReturnType<typeof useBoardActions>;

export function BoardInspector() {
  const selection = useBoardSelection();
  const boardState = useBoardState();
  const actions = useBoardActions();

  if (!selection || !boardState)
    return (
      <section className="panel">
        <p className="muted">Click a piece or building on the board to move or change it.</p>
      </section>
    );
  return (
    <section className="panel">
      <TokenDetail
        key={`${selection.kind}:${selection.id}:${selection.location}`}
        selection={selection}
        boardState={boardState}
        actions={actions}
      />
    </section>
  );
}

/** One click for a space next door, two for any other on the board, and the list for the keyboard. */
function MoveRow({
  kind,
  name,
  from,
  onMove,
}: {
  kind: string;
  name: string;
  from: string;
  onMove: (to: string) => void;
}) {
  const [to, setTo] = useState(from);
  const pick = usePickOnBoard(onMove);
  return (
    <>
      <button
        className="tower-drop"
        disabled={!pick.ready}
        onClick={() =>
          pick.armed ? pick.cancel() : pick.arm({ kind, label: `Move ${name}`, targets: 'all' })
        }
      >
        {pick.armed ? 'Cancel — click a space…' : 'Move: click a space'}
      </button>
      <div className="board-neighbors" role="group" aria-label="Move next door">
        {neighborsOf(from).map((l) => (
          <button key={l} onClick={() => onMove(l)}>
            {l}
          </button>
        ))}
      </div>
      <div className="board-move">
        <LocationSelect value={to} onChange={setTo} />
        <button disabled={to === from} onClick={() => onMove(to)}>
          Move
        </button>
      </div>
    </>
  );
}

function StatusRow({
  status,
  onChange,
}: {
  status: FoeStatus;
  onChange: (status: FoeStatus) => void;
}) {
  return (
    <label>
      Status
      <select value={status} onChange={(e) => onChange(e.target.value as FoeStatus)}>
        {FOE_STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </label>
  );
}

function TokenDetail({
  selection,
  boardState,
  actions,
}: {
  selection: TokenSelection;
  boardState: BoardState;
  actions: BoardActions;
}) {
  const { kind, id, location } = selection;
  const session = useSession();
  const bag = useSkullBag();
  const [blocked, setBlocked] = useState('');
  // Still selected where it lands, for a move of several spaces.
  const select = useSelectOnBoard();
  const move = (token: string, to: string) => {
    actions.moveToken(token, to);
    select({ kind, id: token, location: to });
  };

  if (kind === 'foe') {
    const foe = boardState.tokens[id];
    if (!foe || foe.typeId !== 'foe') return <Gone />;
    const level = foeLevelOf(foe.art ?? '');
    const status = level ? statusForLevel(boardState, level) : 'ready';
    return (
      <>
        <h3 className="board-detail-title">
          {foeName(foe.art ?? '')} <span className="muted">· foe</span>
        </h3>
        <ul className="rows">
          <li>
            <span>Location</span>
            <span>{foe.location}</span>
          </li>
        </ul>
        {level && (
          <>
            <StatusRow status={status} onChange={(s) => actions.setLevelStatus(level, s)} />
            <p className="muted">
              Applies to every {levelLabel(session.config.foes, level)}, placed or not yet placed.
            </p>
          </>
        )}
        <MoveRow
          kind={kind}
          name={foeName(foe.art ?? '')}
          from={foe.location}
          onMove={(to) => move(id, to)}
        />
        <button className="board-remove" onClick={() => actions.removeFoe(id)}>
          Remove foe
        </button>
      </>
    );
  }

  if (kind === 'hero') {
    const hero = boardState.tokens[id];
    if (!hero || hero.typeId !== 'hero') return <Gone />;
    const owner = hero.data?.owner as string | undefined;
    return (
      <>
        <h3 className="board-detail-title">
          {heroName(id)} <span className="muted">· hero</span>
        </h3>
        <ul className="rows">
          <li>
            <span>Location</span>
            <span>{hero.location}</span>
          </li>
          {owner && (
            <li>
              <span>Kingdom</span>
              <span>
                {LOCATIONS.find((l) => l.name === location)?.kingdom} (home: {owner})
              </span>
            </li>
          )}
        </ul>
        <MoveRow
          kind={kind}
          name={heroName(id)}
          from={hero.location}
          onMove={(to) => move(id, to)}
        />
        <button className="board-remove" onClick={() => actions.removeHero(id)}>
          Remove hero
        </button>
      </>
    );
  }

  if (kind === 'adversary') {
    const adv = adversaryOf(boardState);
    if (!adv) return <Gone />;
    return (
      <>
        <h3 className="board-detail-title">
          {adversaryName(adv.id)} <span className="muted">· adversary</span>
        </h3>
        <ul className="rows">
          <li>
            <span>Location</span>
            <span>{adv.location ?? '—'}</span>
          </li>
        </ul>
        <MoveRow
          kind={kind}
          name={adversaryName(adv.id)}
          from={adv.location ?? ''}
          onMove={(to) => move(adv.id, to)}
        />
        <button className="board-remove" onClick={() => actions.clearAdversary()}>
          Clear adversary
        </button>
      </>
    );
  }

  // 'building' or 'marker' — both host on a location.
  const building =
    boardState.tokens[location]?.typeId === 'building'
      ? buildingAt(boardState, location)
      : undefined;
  const skulls = skullsAt(boardState, location);
  const limit = skullLimit(boardState, location);
  const markers = markersAt(boardState, location);
  /** Every space with a marker of this kind: a goal's Siege Trees all leave at once. */
  const alike = LOCATIONS.map((l) => l.name).filter((l) => markersAt(boardState, l).includes(id));
  const monument = monumentAt(boardState, location);
  const foundation = foundationAt(boardState, location);
  /** The companion app says where the foundations are, and when they're built on. */
  const fixed = (m: string) => !!session.config.monuments && foundationOf(m) !== undefined;
  const offerings = foundation ? offeringsFor(boardState, foundation) : 0;
  const card = monumentText(monument ?? foundation ?? '');
  const covenant = session.config.expansions?.includes('covenant');
  const doom = doomAt(boardState, location);
  const alliances = session.config.expansions?.includes('alliances');
  const power = powerAt(boardState, location);
  const guild = guildAt(session.guilds, location);
  const heroesHere = Object.values(boardState.tokens).filter(
    (t) => t.typeId === 'hero' && t.location === location,
  );
  return (
    <>
      <h3 className="board-detail-title">
        {location} <span className="muted">· space</span>
      </h3>
      {building && !foundation && (
        <>
          <ul className="rows">
            {guild && (
              <li>
                <span>{guild.name}</span>
                <span>guild hall, rank {session.guilds!.seats[guild.id].rank}</span>
              </li>
            )}
            <li>
              <span>Skulls</span>
              <span>
                {skulls}
                {limit < Infinity && ` / ${limit}`}
                {doom > 0 && ` (${doom} doom)`}
              </span>
            </li>
            <li>
              <span>Building</span>
              <span className={building.destroyed ? 'board-destroyed' : ''}>
                {building.destroyed ? 'destroyed' : 'standing'}
              </span>
            </li>
          </ul>
          <div className="board-detail-actions">
            <button onClick={() => actions.addSkull(location, 1)}>
              {alliances ? '+ skull (drawn)' : '+ skull'}
            </button>
            {alliances && (
              <button disabled={!bag?.plain} onClick={() => actions.addSkull(location, 1, 'plain')}>
                + regular
              </button>
            )}
            <button
              disabled={skullsOf(boardState, location, 'plain') <= 0}
              onClick={() => actions.removeSkull(location, 1)}
            >
              {alliances ? '− regular' : '− skull'}
            </button>
          </div>
          {covenant && (
            <div className="board-detail-actions">
              <button onClick={() => actions.addSkull(location, 1, 'doom')}>+ doom skull</button>
              <button disabled={doom <= 0} onClick={() => actions.removeSkull(location, 1, 'doom')}>
                − doom skull
              </button>
            </div>
          )}
          {alliances &&
            POWER_SKULLS.map((kind) => (
              <div className="stat" key={kind}>
                <span className="stat-label">
                  {kind}
                  {!!power[kind] && ` (enter: lose ${POWER_EFFECTS[kind]})`}
                </span>
                <button
                  disabled={!power[kind]}
                  onClick={() => actions.removeSkull(location, 1, kind)}
                  aria-label={`Remove a ${kind} skull`}
                >
                  −
                </button>
                <span className="stat-value">{power[kind] ?? 0}</span>
                <button
                  disabled={!bag?.[kind]}
                  onClick={() => actions.addSkull(location, 1, kind)}
                  aria-label={`Add a ${kind} skull`}
                >
                  +
                </button>
              </div>
            ))}
          {building.destroyed && (
            <button className="board-remove" onClick={() => actions.restoreBuilding(location)}>
              Rebuild
            </button>
          )}
        </>
      )}
      {card && (
        <>
          <h3>{card.name}</h3>
          <p className="muted">{monument ? 'Monument, built' : 'Foundation, not built yet'}</p>
          {card.lines.map(([label, text]) => (
            <p className="pb-said" key={text}>
              <strong>{label}</strong> {text}
            </p>
          ))}
          {foundation && (
            <div className="board-detail-actions">
              <span>
                Offerings: {offerings} / {OFFERINGS}
              </span>
              <button
                disabled={offerings <= 0}
                onClick={() => actions.setOfferings(foundation, offerings - 1)}
                aria-label="Remove an offering"
              >
                −
              </button>
              <button
                disabled={offerings >= OFFERINGS}
                onClick={() => actions.setOfferings(foundation, offerings + 1)}
                aria-label="Add an offering"
              >
                +
              </button>
            </div>
          )}
          {session.config.monuments && companionLink ? (
            <p className="muted">
              {monument
                ? 'If it’s destroyed, hold its button on your app’s Monument screen.'
                : 'With 3 offerings, a hero here can build it: hold its button on your app’s Monument screen.'}
            </p>
          ) : monument ? (
            <button className="board-remove" onClick={() => actions.setMonument(location, null)}>
              Remove the Monument
            </button>
          ) : (
            building &&
            !building.destroyed && (
              <button
                className="tower-drop"
                onClick={() => {
                  actions.setSpaceMarker(location, foundationId(foundation!), false);
                  actions.setOfferings(foundation!, 0);
                  actions.setMonument(location, foundation!);
                  select({ kind: 'building', id: location, location });
                }}
              >
                Build the Monument
              </button>
            )
          )}
        </>
      )}
      {monument === COLOSSUS && (
        <>
          <MoveRow
            key={location}
            kind="building"
            name={card?.name ?? ''}
            from={location}
            onMove={(to) => {
              if (!colossusFits(boardState, to)) return setBlocked(to);
              setBlocked('');
              actions.moveColossus(location, to);
              // The hero who reinforces goes with it. With more than one here, only the players know who that is.
              if (heroesHere.length === 1) actions.moveToken(heroesHere[0].id, to);
              select({ kind: 'building', id: to, location: to });
            }}
          />
          <p className="muted">
            {heroesHere.length === 1
              ? `${heroName(heroesHere[0].id)} goes with it.`
              : 'Move the hero who used it to the same space.'}
          </p>
          {blocked && !colossusFits(boardState, blocked) && (
            <p className="muted" role="status">
              {blocked} has a building or foundation, so it can’t go there.
            </p>
          )}
        </>
      )}
      {markers.length > 0 && (
        <>
          <h3>Markers</h3>
          <ul className="pb-chips">
            {markers.map((m) => (
              <li className="pb-chip" key={m}>
                <span>{markerName(m)}</span>
                {!fixed(m) && (
                  <button
                    onClick={() => actions.setSpaceMarker(location, m, false)}
                    aria-label={`Remove ${markerName(m)}`}
                  >
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {kind === 'marker' && markers.includes(id) && !fixed(id) && (
        <MoveRow
          key={id}
          kind={kind}
          name={markerName(id)}
          from={location}
          onMove={(to) => {
            // A space shows one of each kind, so a second would vanish into the first.
            if (markersAt(boardState, to).includes(id)) return setBlocked(to);
            setBlocked('');
            actions.setSpaceMarker(location, id, false);
            actions.setSpaceMarker(to, id, true);
            select({ kind, id, location: to });
          }}
        />
      )}
      {kind === 'marker' && !fixed(id) && alike.length > 1 && (
        <button
          className="board-remove"
          onClick={() => alike.forEach((l) => actions.setSpaceMarker(l, id, false))}
        >
          Remove all {alike.length}: {markerName(id)}
        </button>
      )}
      {kind === 'marker' && blocked && markersAt(boardState, blocked).includes(id) && (
        <p className="muted" role="status">
          {blocked} already has one of these, and shows only one. It stays here.
        </p>
      )}
      {!building && markers.length === 0 && <p className="muted">Nothing here.</p>}
    </>
  );
}

function Gone() {
  return <p className="muted">That token is no longer on the board.</p>;
}
