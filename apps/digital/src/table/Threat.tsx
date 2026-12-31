/** A level's foes: how angry they are, how many are out, and where. */
import { useRef } from 'react';
import { useBoardActions } from '@/lib/hooks';
import { FOE_STATUSES } from '@/lib/udtData';
import { Against, type Odd } from './Advantages';
import { foeArt, statusStep } from './bits';
import type { Facts } from './facts';

export function Threat({
  t,
  odds,
  onFind,
}: {
  t: Facts['threats'][number];
  /** What the picked hero would have against them. */
  odds: Odd | null;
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
        aria-label={
          t.foes.length
            ? `Find ${t.name}, ${t.foes.length} on the board`
            : `${t.name}: none on the board`
        }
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
      <Against odds={odds} name={t.name} />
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
