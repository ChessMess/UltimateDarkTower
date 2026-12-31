/** What you can do with what you picked: a piece, or a space. */
import type { CSSProperties, ReactNode } from 'react';
import { monumentAt } from 'ultimatedarktowerboard';
import {
  foeLevelOf,
  foeName,
  heroName,
  LOCATIONS,
  statusForLevel,
} from '@/features/board/boardData';
import { monumentText } from '@/features/player-board/cardText';
import { useBoardActions } from '@/lib/hooks';
import { foundationAt, OFFERINGS, offeringsFor } from '@/lib/monuments';
import { FOE_BY_ID, FOE_STATUSES } from '@/lib/udtData';
import { skullName } from '@/session';
import { useGameStore } from '@/state/gameStore';
import { foeArt } from './bits';
import { putSkull, type Facts } from './facts';
import { occupants, Portrait } from './Here';
import { bazaarOf } from './Market';
import { Sigil } from './sigils';

/** What a picked hero can do where they stand. It sits on their own card. */
export function HeroDeeds({
  f,
  id,
  at,
  more,
  onMore,
  onMarket,
}: {
  f: Facts;
  id: string;
  at: string;
  more: boolean;
  onMore(): void;
  onMarket(id: string): void;
}) {
  const a = useBoardActions();
  const building = f.buildings.find((b) => b.name === at);
  return (
    <div className="do">
      {building &&
        building.skulls > 0 &&
        building.kinds.map((k) => (
          <button key={k} className="verd" onClick={() => a.removeSkull(at, 1, k)}>
            Cleanse{k === 'plain' ? '' : ` ${k}`}
          </button>
        ))}
      {bazaarOf(f, id) && (
        <button className="gild" onClick={() => onMarket(id)}>
          Market
        </button>
      )}
      <button aria-expanded={more} onClick={onMore}>
        More…
      </button>
    </div>
  );
}

/** A picked foe's or adversary's bar. */
export function Deeds({
  f,
  kind,
  id,
  at,
  more,
  onMore,
}: {
  f: Facts;
  kind: string;
  id: string;
  at: string;
  more: boolean;
  onMore(): void;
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

interface Petal {
  key: string;
  label: string;
  run(): void;
  body: ReactNode;
  className?: string;
}
export function Wheel({ f, at, onMore }: { f: Facts; at: string; onMore(): void }) {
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
        label: `Take a ${skullName(k)} off`,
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
      run: () => a.addFoe(x, at),
    });
  if (building && !building.destroyed)
    for (const { kind } of f.pending.length ? f.pending : [{ kind: undefined }])
      petals.push({
        key: `more-${kind}`,
        label: kind ? `Put the fallen ${skullName(kind)} on` : 'Put a skull on',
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
                '--x': `${Math.cos(angle) * 122}px`,
                '--y': `${Math.sin(angle) * 122}px`,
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
        <Site f={f} at={at} />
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

/** A Monument, or the foundation that waits for one and what earns its next offering. */
function Site({ f, at }: { f: Facts; at: string }) {
  const a = useBoardActions();
  const foundation = foundationAt(f.board!, at);
  const card = monumentText(foundation ?? monumentAt(f.board!, at) ?? '');
  if (!card) return null;
  const n = foundation ? offeringsFor(f.board!, foundation) : 0;
  return (
    <span className="site">
      <b>{card.name}</b>
      {card.lines
        .filter(([label]) => (label === 'Offering') === Boolean(foundation))
        .map(([label, text]) => (
          <span key={text}>{foundation ? text : `${label}: ${text}`}</span>
        ))}
      {foundation && (
        <span className="offerings">
          <button
            disabled={n <= 0}
            aria-label="Remove an offering"
            onClick={() => a.setOfferings(foundation, n - 1)}
          >
            −
          </button>
          {n} / {OFFERINGS} offerings
          <button
            disabled={n >= OFFERINGS}
            aria-label="Add an offering"
            onClick={() => a.setOfferings(foundation, n + 1)}
          >
            +
          </button>
        </span>
      )}
    </span>
  );
}
