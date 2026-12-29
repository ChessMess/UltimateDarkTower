/** PROTOTYPE. Small pieces shared by the versions. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { glyphSvg } from '@udtc/assets/glyphs';
import { tokenUrls } from '@udtc/assets/tokens';
import { makeTokenImageResolver } from 'ultimatedarktowerboard';
import { FOE_STATUSES } from '@/lib/udtData';
import { usePlayerBoardAction } from '@/lib/hooks';
import { corruptionLoss, withResource, type PlayerBoard, type ResourceKey } from '@/session';
import { PlayerBoardCard } from '@/features/player-board/PlayerBoardCard';
import type { Facts } from './facts';

const art = makeTokenImageResolver(tokenUrls);
export const foeArt = (id: string) => art({ kind: 'foe', id }, '3d') ?? undefined;
export const adversaryArt = (id: string) => art({ kind: 'adversary', id }, '3d') ?? undefined;
export const statusStep = (status: string) => FOE_STATUSES.indexOf(status as never);

/** A number that shows it changed. */
export function Count({ value, className = '' }: { value: number; className?: string }) {
  const [[was, now], move] = useState([value, value]);
  if (now !== value) move([now, value]);
  const way = now > was ? 'up' : now < was ? 'down' : '';
  return (
    <b key={value} className={`count ${way} ${className}`}>
      {value}
    </b>
  );
}

export function Resource({
  pb,
  name,
  label,
}: {
  pb: PlayerBoard;
  name: ResourceKey;
  label: string;
}) {
  const update = usePlayerBoardAction();
  const by = (n: number) => update(pb.heroId, (b) => withResource(b, name, n));
  const value = pb[name] ?? 0;
  return (
    <div className={`res res-${name}`}>
      <button onClick={() => by(-1)} disabled={value <= 0} aria-label={`One ${label} fewer`}>
        −
      </button>
      <span>
        <Count value={value} />
        <small>{label}</small>
      </span>
      <button onClick={() => by(1)} aria-label={`One ${label} more`}>
        +
      </button>
    </div>
  );
}

/** Corruptions towards the one that loses the game. */
export function Corruption({ pb }: { pb: PlayerBoard }) {
  const loss = corruptionLoss(pb.heroId);
  const n = pb.corruptions.length;
  return (
    <span
      className={`corr${n >= loss - 1 ? ' is-near' : ''}`}
      role="img"
      aria-label={`${n} of ${loss} corruptions`}
      title={`${n} corruptions: the ${loss === 3 ? '3rd' : '4th'} loses the game`}
    >
      {Array.from({ length: loss }, (_, i) => (
        <i key={i} className={i < n ? 'on' : ''} />
      ))}
    </span>
  );
}

export function Glyph({ name }: { name: string }) {
  const src = glyphSvg[name.toLowerCase() as keyof typeof glyphSvg];
  return (
    <i
      className="glyph"
      style={{ '--g': `url("${src}")` } as CSSProperties}
      title={`${name} costs 1 spirit`}
      role="img"
      aria-label={`${name} costs 1 spirit`}
    />
  );
}

/** Skulls on a building, out of the number that brings it down. */
export function SkullMeter({ b }: { b: Facts['buildings'][number] }) {
  return (
    <span
      className={`skulls${b.destroyed ? ' is-gone' : b.skulls >= b.limit - 1 ? ' is-near' : ''}`}
      role="img"
      aria-label={b.destroyed ? 'destroyed' : `${b.skulls} skulls of ${b.limit}`}
    >
      {Array.from({ length: Number.isFinite(b.limit) ? b.limit : 4 }, (_, i) => (
        <i key={i} className={i < b.skulls ? 'on' : ''} />
      ))}
    </span>
  );
}

/** Six months of turns, the ones gone filled in. */
export function Timeline({ f }: { f: Facts }) {
  return (
    <ol className="timeline" aria-label={`Month ${f.month} of ${f.months}, turn ${f.turn}`}>
      {Array.from({ length: f.months }, (_, m) => (
        <li key={m} className={m + 1 === f.month ? 'now' : m + 1 < f.month ? 'gone' : ''}>
          {Array.from({ length: f.turns }, (_, t) => (
            <i
              key={t}
              className={
                m + 1 < f.month || (m + 1 === f.month && t + 1 < f.turn)
                  ? 'gone'
                  : m + 1 === f.month && t + 1 === f.turn
                    ? 'now'
                    : ''
              }
            />
          ))}
        </li>
      ))}
    </ol>
  );
}

/** A hero's whole board, over the table. */
export function HeroSheet({
  pb,
  onClose,
  children,
}: {
  pb: PlayerBoard;
  onClose(): void;
  children?: ReactNode;
}) {
  const update = usePlayerBoardAction();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="sheet"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
      aria-label="Hero board"
    >
      <button className="sheet-x" onClick={() => ref.current?.close()}>
        Close
      </button>
      {children}
      <PlayerBoardCard key={pb.heroId} pb={pb} update={(fn) => update(pb.heroId, fn)} />
    </dialog>
  );
}
