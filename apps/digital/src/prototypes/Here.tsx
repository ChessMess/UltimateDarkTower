/** PROTOTYPE. Everything at one space, and everything you can bring to it. */
import { useState } from 'react';
import {
  adversaryOf,
  buildingAt,
  RTDT_BOARD_DEFINITION,
  markersAt,
  neighborsOf,
  skullsAt,
} from 'ultimatedarktowerboard';
import { useBoardActions, usePickOnBoard, useSelectOnBoard } from '@/lib/hooks';
import {
  adversaryName,
  foeLevelOf,
  foeName,
  heroName,
  LOCATIONS,
  statusForLevel,
} from '@/features/board/boardData';
import { BoardInspector } from '@/features/board/BoardInspector';
import { MARKER_GROUPS, markerName } from '@/features/board/markers';
import { nextFoeId } from '@/features/board/foeId';
import { FOE_BY_ID, FOE_STATUSES } from '@/lib/udtData';
import { useGameStore } from '@/state/gameStore';
import type { Kingdom } from '@/session';
import { adversaryArt, foeArt, SkullMeter } from './bits';
import { putSkull, type Facts } from './facts';
import { Sigil } from './sigils';

const terrainOf = (name: string) =>
  RTDT_BOARD_DEFINITION.locations.find((l) => l.name === name)?.terrain;

export interface Occupant {
  id: string;
  kind: 'hero' | 'foe' | 'adversary';
  art: string;
  name: string;
}
export function occupants(f: Facts, location: string): Occupant[] {
  if (!f.board) return [];
  const adversary = adversaryOf(f.board);
  const here: Occupant[] = Object.values(f.board.tokens)
    .filter((t) => t.location === location && (t.typeId === 'hero' || t.typeId === 'foe'))
    .map((t) => ({
      id: t.id,
      kind: t.typeId as 'hero' | 'foe',
      art: t.art ?? t.id,
      name: t.typeId === 'hero' ? heroName(t.id) : foeName(t.art ?? ''),
    }));
  if (adversary?.location === location)
    here.push({
      id: adversary.id,
      kind: 'adversary',
      art: adversary.id,
      name: adversaryName(adversary.id),
    });
  return here;
}
export function Portrait({
  o,
  f,
  size = 44,
}: {
  o: Pick<Occupant, 'kind' | 'art' | 'id'>;
  f: Facts;
  size?: number;
}) {
  if (o.kind === 'hero')
    return (
      <Sigil
        hero={o.id}
        kingdom={
          (f.session.config.heroes.find((h) => h.heroId === o.id)?.homeKingdom ??
            'north') as Kingdom
        }
        size={size}
      />
    );
  return (
    <img
      className="portrait"
      src={o.kind === 'foe' ? foeArt(o.art) : adversaryArt(o.art)}
      alt=""
      width={size}
      height={size}
    />
  );
}

export function Here({
  f,
  location,
  picked,
  onClose,
}: {
  f: Facts;
  location: string;
  picked?: string;
  onClose(): void;
}) {
  const actions = useBoardActions();
  const board = f.board!;
  const land = LOCATIONS.find((l) => l.name === location);
  const building = f.buildings.find((b) => b.name === location);
  const here = occupants(f, location);
  const markers = markersAt(board, location);
  const [adding, setAdding] = useState(false);
  const deep = f.session.config.expansions?.length > 0;
  return (
    <section className={`here k-${land?.kingdom}`} aria-label={location}>
      <header>
        <h2>{location}</h2>
        <p>
          {land?.kingdom}{' '}
          {building ? `· ${building.type}` : terrainOf(location) ? `· ${terrainOf(location)}` : ''}
        </p>
        <button className="x" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </header>
      {here.map((o) => (
        <Piece
          key={o.id}
          o={o}
          f={f}
          location={location}
          first={o.id === picked || (here.length === 1 && !building)}
        />
      ))}
      {building && (
        <div className="row skullrow">
          <SkullMeter b={building} />
          <span className="grow">
            {building.destroyed
              ? 'Destroyed'
              : `${skullsAt(board, location)} skull${skullsAt(board, location) === 1 ? '' : 's'}`}
          </span>
          {building.destroyed ? (
            <button onClick={() => actions.restoreBuilding(location)}>Rebuild</button>
          ) : (
            <>
              {building.kinds.map((k) => (
                <button
                  key={k}
                  onClick={() => actions.removeSkull(location, 1, k)}
                  aria-label={`Take a ${k === 'plain' ? '' : `${k} `}skull off`}
                >
                  − {k === 'plain' ? '' : k}
                </button>
              ))}
              {(f.pending.length ? f.pending : [{ kind: undefined }]).map(({ kind }) => (
                <button
                  key={kind ?? 'new'}
                  onClick={() => putSkull(location, kind)}
                  aria-label={
                    kind
                      ? `Put the fallen ${kind === 'plain' ? '' : `${kind} `}skull on`
                      : 'Put a skull on'
                  }
                >
                  + {kind && kind !== 'plain' ? kind : ''}
                </button>
              ))}
            </>
          )}
        </div>
      )}
      {markers.map((m) => (
        <div className="row" key={m}>
          <span className="grow">{markerName(m)}</span>
          <button onClick={() => actions.setSpaceMarker(location, m, false)}>Take off</button>
        </div>
      ))}
      <Bring
        f={f}
        location={location}
        open={adding || (here.length === 0 && !building)}
        onOpen={() => setAdding(true)}
      />
      {deep && buildingAt(board, location) && <BoardInspector />}
    </section>
  );
}

function Piece({
  o,
  f,
  location,
  first,
}: {
  o: Occupant;
  f: Facts;
  location: string;
  first: boolean;
}) {
  const actions = useBoardActions();
  const select = useSelectOnBoard();
  const move = (to: string) => {
    actions.moveToken(o.id, to);
    select({ kind: o.kind, id: o.id, location: to });
  };
  const pick = usePickOnBoard(move);
  const level = o.kind === 'foe' ? foeLevelOf(o.art) : undefined;
  const status = level && f.board ? statusForLevel(f.board, level) : null;
  return (
    <div className={`piece stat-${status}`}>
      <div className="row">
        <Portrait o={o} f={f} />
        <span className="grow">
          <strong>{o.name}</strong>
          {level && <small>level {level}</small>}
        </span>
        <button
          className="go"
          disabled={!pick.ready}
          onClick={() =>
            pick.armed
              ? pick.cancel()
              : pick.arm({ kind: o.kind, label: `Move ${o.name}`, targets: 'all' })
          }
        >
          {pick.armed ? 'Click a space' : 'Move'}
        </button>
        <button
          onClick={() =>
            o.kind === 'foe'
              ? actions.removeFoe(o.id)
              : o.kind === 'hero'
                ? actions.removeHero(o.id)
                : actions.clearAdversary()
          }
        >
          Remove
        </button>
      </div>
      {first && (
        <div className="next" role="group" aria-label={`Move ${o.name} next door`}>
          {neighborsOf(location).map((l) => (
            <button key={l} onClick={() => move(l)}>
              {l}
            </button>
          ))}
        </div>
      )}
      {level && (
        <div className="status" role="group" aria-label={`Every ${o.name}'s status`}>
          {FOE_STATUSES.map((s) => (
            <button
              key={s}
              className={`stat-${s}`}
              aria-pressed={s === status}
              onClick={() => actions.setLevelStatus(level, s)}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Bring({
  f,
  location,
  open,
  onOpen,
}: {
  f: Facts;
  location: string;
  open: boolean;
  onOpen(): void;
}) {
  const s = useGameStore.getState();
  const { config } = f.session;
  if (!open)
    return (
      <button className="more" onClick={onOpen}>
        Bring something here…
      </button>
    );
  const foes = Object.values(config.foes).filter(Boolean) as string[];
  return (
    <div className="bring">
      <h3>Bring here</h3>
      <div className="tiles">
        {foes.map((id) => (
          <button
            key={id}
            title={`New ${foeName(id)}`}
            onClick={() =>
              s.placeFoe(
                nextFoeId(f.board!.tokens, id),
                id,
                location,
                statusForLevel(f.board!, FOE_BY_ID[id].level),
              )
            }
          >
            <img src={foeArt(id)} alt="" />
            <span>{foeName(id)}</span>
          </button>
        ))}
        {config.adversary && f.adversary?.location !== location && (
          <button
            title={adversaryName(config.adversary)}
            onClick={() => s.setAdversary(config.adversary!, location)}
          >
            <img src={adversaryArt(config.adversary)} alt="" />
            <span>{adversaryName(config.adversary)}</span>
          </button>
        )}
        {config.heroes
          .filter((h) => f.where(h.heroId) !== location)
          .map((h) => (
            <button
              key={h.heroId}
              title={heroName(h.heroId)}
              onClick={() => s.placeHero(h.heroId, location)}
            >
              <Sigil hero={h.heroId} kingdom={h.homeKingdom} size={44} />
              <span>{heroName(h.heroId)}</span>
            </button>
          ))}
      </div>
      <select
        value=""
        aria-label="Place a token here"
        onChange={(e) => e.target.value && s.setSpaceMarker(location, e.target.value, true)}
      >
        <option value="">A quest, dungeon or special token…</option>
        {MARKER_GROUPS.filter((g) => !g.only || config.expansions.includes(g.only)).map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.markers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
