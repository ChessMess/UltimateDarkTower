/** A hero's advantages: a sun with a number wherever there's a foe to fight, and behind it, where they come from. */
import type { ReactNode } from 'react';
import {
  advantagesOf,
  rivalFrom,
  rivalsOf,
  type Grant,
  type Rival,
  type Tally,
} from '@/lib/advantages';
import type { AdvantageType } from '@/lib/udtData';
import { panelScale } from './phone';
import { heroName } from '@/features/board/boardData';
import type { PlayerBoard } from '@/session';
import { adversaryArt, foeArt } from './bits';
import type { Facts } from './facts';
import './advantages.css';

/** On a 24×24 field, in strokes. */
const SIGNS: Record<AdvantageType, string> = {
  Melee: 'M4 4l12 12M20 4 8 16M13 19l6-6M5 13l6 6M17 17l3 3M7 17l-3 3',
  Magic: 'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z',
  Stealth: 'M2 12c3-5 6.5-7 10-7s7 2 10 7c-3 5-6.5 7-10 7S5 17 2 12ZM4 20 20 4',
  Beast: 'M6 3c0 7-1 12-3 18M12 3c0 7-1 12-3 18M18 3c0 7-1 12-3 18',
  Humanoid: 'M12 3a4 4 0 1 0 .1 0ZM4 21c0-6 3-9 8-9s8 3 8 9',
  Undead:
    'M12 3c-5 0-8 3-8 7.5 0 3 1.5 4.5 3 5.5v4h10v-4c1.5-1 3-2.5 3-5.5C20 6 17 3 12 3ZM9 11v.1M15 11v.1',
  Wild: 'M12 7.5a4.5 4.5 0 1 0 .1 0ZM12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8',
};
export const Sign = ({ type }: { type: AdvantageType }) => (
  <svg className={`adv-sign is-${type}`} viewBox="0 0 24 24" aria-hidden="true">
    <path d={SIGNS[type]} />
  </svg>
);

const RAYS = Array.from({ length: 24 }, (_, i) => {
  const r = i % 2 ? 37 : 49;
  const a = (i * Math.PI) / 12;
  return `${(50 + r * Math.sin(a)).toFixed(1)} ${(50 - r * Math.cos(a)).toFixed(1)}`;
}).join('L');
/** The sun that the companion's battle cards have you press to spend one. */
export const Sun = ({ n }: { n: ReactNode }) => (
  <span className={`sun${n === 0 ? ' is-none' : ''}`}>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <path d={`M${RAYS}Z`} />
    </svg>
    <b className={String(n).length > 2 ? 'is-long' : undefined}>{n}</b>
  </span>
);

const face = (r: Rival) => (r.level === 5 ? adversaryArt(r.id) : foeArt(r.id));
const plural = (n: number) => `${n} advantage${n === 1 ? '' : 's'}`;

/** One sun for each kind of foe the hero could battle now, on the top edge of their card. */
export function Odds({ pb, f }: { pb: PlayerBoard; f: Facts }) {
  const at = f.where(pb.heroId);
  if (!at || !f.board || f.ended) return null;
  const rivals = rivalsOf(f.board, pb, at);
  if (!rivals.length) return null;
  return (
    <div className="odds">
      {rivals.map((r) => {
        const t = advantagesOf(f.session, f.board!, pb, at, r);
        const id = `odds-${pb.heroId}-${r.id}-${r.location.replace(/\W/g, '')}`;
        return (
          <div key={id}>
            <button
              className="odd"
              popoverTarget={id}
              aria-label={`${heroName(pb.heroId)} has ${plural(t.total)} against ${r.name}. Show why`}
              onClick={(e) => {
                const card = e.currentTarget.closest('.tablet')!.getBoundingClientRect();
                document
                  .getElementById(id)!
                  .style.setProperty(
                    '--at',
                    `${Math.round((card.x + card.width / 2) / panelScale())}px`,
                  );
              }}
            >
              <img src={face(r)} alt="" />
              <Sun n={t.total} />
            </button>
            <div popover="auto" id={id} className="pop why" role="group" aria-label={r.name}>
              <Why t={t} r={r} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Row({ g }: { g: Grant }) {
  return (
    <li>
      <Sign type={g.type} />
      <span>
        <strong>{g.name}</strong>
        <small>
          {g.type}
          {g.when ? `, ${g.when}` : ''}
        </small>
      </span>
      <b>+{g.count}</b>
    </li>
  );
}

function Why({ t, r }: { t: Tally; r: Rival }) {
  return (
    <>
      <header>
        <Sun n={t.total} />
        <div>
          <h3>
            {t.total === 1 ? 'advantage' : 'advantages'} against {r.name}
          </h3>
          <p className="kinds">
            {r.traits.map((x) => (
              <span key={x}>
                <Sign type={x} /> {x}
              </span>
            ))}
          </p>
        </div>
        <img src={face(r)} alt="" />
      </header>
      {t.limits.map((l) => (
        <p className="limit" key={l}>
          {l}
        </p>
      ))}
      {t.counts.length > 0 && (
        <ul className="sum">
          {[...t.counts]
            .sort((a, b) => b.count - a.count)
            .map((g, i) => (
              <Row key={i} g={g} />
            ))}
        </ul>
      )}
      {t.offers.length > 0 && (
        <section>
          <h4>You could also use</h4>
          {t.offers.map((o, i) => (
            <p key={i}>
              <strong>{o.name}</strong> {o.text}
            </p>
          ))}
        </section>
      )}
      {t.idle.length > 0 && (
        <section className="idle">
          <h4>No use here</h4>
          <p>
            {t.idle
              .map((g) => `${g.name} (+${g.count} ${g.type}${g.when ? ` ${g.when}` : ''})`)
              .join(', ')}
          </p>
        </section>
      )}
      {t.notes.map((n) => (
        <p className="note" key={n}>
          {n}
        </p>
      ))}
    </>
  );
}

const ORDER = Object.keys(SIGNS) as AdvantageType[];
/** What a hero would bring to a battle where they stand, by kind. */
export function Strengths({ pb, f }: { pb: PlayerBoard; f: Facts }) {
  const at = f.where(pb.heroId);
  if (!at || !f.board) return null;
  const { counts, limits } = advantagesOf(f.session, f.board, pb, at);
  const of = (type: AdvantageType) =>
    counts.reduce((n, g) => n + (g.type === type ? g.count : 0), 0);
  return (
    <section className="strengths">
      <h3>Advantages in a battle here</h3>
      <p>
        {counts.length
          ? ORDER.filter(of).map((x) => (
              <span key={x}>
                <Sign type={x} /> <b>{of(x)}</b> {x}
              </span>
            ))
          : 'None'}
      </p>
      {limits.map((l) => (
        <p className="limit" key={l}>
          {l}
        </p>
      ))}
    </section>
  );
}

/** What a hero would have on another space, against each kind of foe there. */
export function OddsAt({ pb, f, at }: { pb: PlayerBoard; f: Facts; at: string }) {
  return rivalsOf(f.board!, pb, at)
    .filter((r) => r.location === at)
    .map((r) => (
      <Against
        key={r.id}
        name={r.name}
        odds={{
          n: advantagesOf(f.session, f.board!, pb, at, r).total,
          hero: heroName(pb.heroId),
        }}
      />
    ));
}

export interface Odd {
  n: number | string;
  hero: string;
}
/** The picked hero's number, beside a foe. */
export const Against = ({ odds, name }: { odds: Odd | null; name: string }) =>
  odds && (
    <i
      className="against"
      role="img"
      title={`${odds.hero} would have ${odds.n} against ${name}`}
      aria-label={`${odds.hero} would have ${odds.n} advantages against ${name}`}
    >
      <Sun n={odds.n} />
    </i>
  );

/** What a hero would have against foes of one kind, standing with each: "4", or "3–5" when it depends on which. */
export function oddsAgainst(f: Facts, pb: PlayerBoard, id: string, spaces: readonly string[]) {
  const totals = spaces.map(
    (l) => advantagesOf(f.session, f.board!, pb, l, rivalFrom(id, l)).total,
  );
  const [low, high] = [Math.min(...totals), Math.max(...totals)];
  return low === high ? low : `${low}–${high}`;
}
