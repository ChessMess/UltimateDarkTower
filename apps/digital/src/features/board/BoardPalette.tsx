/**
 * Placement palette (PRD-02 FR-02.3–FR-02.8). The official app says *what* goes *where*; the
 * player mirrors it here. Pick a token kind + its details, then either choose a target from the
 * grouped location list and press Place, or arm "click a space" and tap the 2D/3D board.
 *
 * All mutations route through the board source via the store — never the controller directly.
 */
import { useState } from 'react';
import { ADVERSARY_ROSTER, FOE_STATUSES } from '@/lib/udtData';
import type { FoeStatus, TokenSelection } from 'ultimatedarktowerboard';
import { adversaryOf, foesOf, heroesOf } from 'ultimatedarktowerboard';
import { useBoardActions, useBoardState, usePickOnBoard, useSession } from '@/lib/hooks';
import {
  BUILDING_LOCATIONS,
  FOE_LEVELS,
  LOCATIONS,
  adversaryName,
  foeLevelOf,
  foeName,
  heroName,
  levelLabel,
  statusForLevel,
} from './boardData';
import { LocationSelect } from './LocationSelect';
import { MARKER_GROUPS, markerName } from './markers';
import { nextFoeId } from './foeId';

type PlaceKind = 'foe' | 'hero' | 'adversary' | 'skull' | 'marker';

/** Map a palette kind to the renderer's selection kind + which spaces are valid targets. */
const ARM_KIND: Record<PlaceKind, { kind: TokenSelection['kind']; targets: 'all' | 'buildings' }> =
  {
    foe: { kind: 'foe', targets: 'all' },
    hero: { kind: 'hero', targets: 'all' },
    adversary: { kind: 'adversary', targets: 'all' },
    skull: { kind: 'building', targets: 'buildings' },
    marker: { kind: 'marker', targets: 'all' },
  };

export function BoardPalette() {
  const boardState = useBoardState();
  const session = useSession();
  const { placeFoe, placeHero, setAdversary, addSkull, setSpaceMarker, setLevelStatus } =
    useBoardActions();

  const heroes = session.config.heroes;
  const covenant = session.config.expansions.includes('covenant');

  const [kind, setKind] = useState<PlaceKind>('foe');
  const [foeType, setFoeType] = useState(FOE_LEVELS[0]?.foes[0]?.id ?? '');
  const [heroId, setHeroId] = useState(heroes[0]?.heroId ?? '');
  const [advId, setAdvId] = useState(session.config.adversary ?? ADVERSARY_ROSTER[0]?.id ?? '');
  const [marker, setMarker] = useState(MARKER_GROUPS[0].markers[0].id);
  const [location, setLocation] = useState(LOCATIONS[0]?.name ?? '');

  // Derive (rather than store-via-effect) the effective hero + target, so the controls stay
  // valid as the game/kind changes: fall back to a real hero, and to a building when placing skulls.
  const effectiveHeroId = heroes.some((h) => h.heroId === heroId)
    ? heroId
    : (heroes[0]?.heroId ?? '');
  const isBuilding = (name: string) => BUILDING_LOCATIONS.some((b) => b.name === name);
  const placeLocation =
    kind === 'skull' && !isBuilding(location) ? (BUILDING_LOCATIONS[0]?.name ?? '') : location;

  const ready = Boolean(boardState);
  const canPlace =
    kind === 'hero' ? Boolean(effectiveHeroId) : kind === 'foe' ? Boolean(foeType) : true;

  /** Perform the current placement at `loc`. */
  const placeAt = (loc: string) => {
    if (!loc) return;
    switch (kind) {
      case 'foe': {
        if (!foeType) break;
        const level = foeLevelOf(foeType);
        const status = level && boardState ? statusForLevel(boardState, level) : undefined;
        placeFoe(nextFoeId(boardState?.tokens ?? {}, foeType), foeType, loc, status);
        break;
      }
      case 'hero':
        if (effectiveHeroId) placeHero(effectiveHeroId, loc);
        break;
      case 'adversary':
        if (advId) setAdversary(advId, loc);
        break;
      case 'skull':
        addSkull(loc, 1);
        break;
      case 'marker':
        setSpaceMarker(loc, marker, true);
        break;
    }
  };

  const pick = usePickOnBoard(placeAt);

  const armLabel = () => {
    switch (kind) {
      case 'foe':
        return `${foeName(foeType)} (foe)`;
      case 'hero':
        return `${heroName(effectiveHeroId)} (hero)`;
      case 'adversary':
        return `${adversaryName(advId)} (adversary)`;
      case 'skull':
        return 'skull (building)';
      case 'marker':
        return `${markerName(marker)} (marker)`;
    }
  };

  const armOnBoard = () =>
    pick.arm({ kind: ARM_KIND[kind].kind, label: armLabel(), targets: ARM_KIND[kind].targets });

  const buildingsOnly = kind === 'skull';

  return (
    <section className="panel">
      <h2>Place on board</h2>
      {!ready && <p className="muted">Loading board…</p>}

      <label>
        What
        <select value={kind} onChange={(e) => setKind(e.target.value as PlaceKind)}>
          <option value="foe">Foe (L2–4)</option>
          <option value="hero">Hero</option>
          <option value="adversary">Adversary (L5)</option>
          <option value="skull">Skull (on building)</option>
          <option value="marker">Quest, dungeon or special token</option>
        </select>
      </label>

      {kind === 'foe' && (
        <label>
          Foe
          <select value={foeType} onChange={(e) => setFoeType(e.target.value)}>
            {FOE_LEVELS.map((group) => (
              <optgroup key={group.level} label={`Level ${group.level}`}>
                {group.foes.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      )}

      {kind === 'hero' &&
        (heroes.length ? (
          <label>
            Hero
            <select value={effectiveHeroId} onChange={(e) => setHeroId(e.target.value)}>
              {heroes.map((h) => (
                <option key={h.heroId} value={h.heroId}>
                  {heroName(h.heroId)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="muted">No heroes in play — start a game with “New”.</p>
        ))}

      {kind === 'adversary' && (
        <label>
          Adversary
          <select value={advId} onChange={(e) => setAdvId(e.target.value)}>
            {ADVERSARY_ROSTER.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {kind === 'marker' && (
        <label>
          Marker
          <select value={marker} onChange={(e) => setMarker(e.target.value)}>
            {MARKER_GROUPS.filter((g) => !g.covenant || covenant).map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.markers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      )}

      <label>
        Location
        <LocationSelect
          value={placeLocation}
          onChange={setLocation}
          buildingsOnly={buildingsOnly}
        />
      </label>

      <div className="board-place-actions">
        <button disabled={!ready || !canPlace} onClick={() => placeAt(placeLocation)}>
          Place
        </button>
        {pick.armed ? (
          <button className="board-arm-cancel" onClick={pick.cancel}>
            Cancel — tap a space…
          </button>
        ) : (
          <button disabled={!ready || !canPlace || !pick.ready} onClick={armOnBoard}>
            Pick on board
          </button>
        )}
      </div>

      {boardState && (
        <details>
          <summary>Threat status</summary>
          <p className="muted">Applies to every foe of that level, placed or not yet placed.</p>
          {FOE_LEVELS.map((group) => (
            <label key={group.level}>
              {levelLabel(session.config.foes, group.level)}
              <select
                value={statusForLevel(boardState, group.level)}
                onChange={(e) => setLevelStatus(group.level, e.target.value as FoeStatus)}
              >
                {FOE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </details>
      )}

      {boardState && (
        <p className="muted board-counts">
          {foesOf(boardState).length} foes · {heroesOf(boardState).length} heroes
          {adversaryOf(boardState)?.location ? ' · adversary placed' : ''}
        </p>
      )}
    </section>
  );
}
