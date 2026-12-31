/** The heroes' tablets, and the whole board that each one grows into. */
import {
  useEffect,
  useRef,
  type CSSProperties,
  type PointerEvent as RPointerEvent,
  type ReactNode,
} from 'react';
import { panelScale } from './phone';
import { heroName } from '@/features/board/boardData';
import { cardText, heroSheet } from '@/features/player-board/cardText';
import { PlayerBoardCard } from '@/features/player-board/PlayerBoardCard';
import { usePlayerBoardAction } from '@/lib/hooks';
import type { PlayerBoard } from '@/session';
import { Odds, Strengths } from './Advantages';
import { Corruption, Glyph, Resource } from './bits';
import type { Facts } from './facts';
import { Sigil } from './sigils';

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
          .style.setProperty('--at', `${Math.round((card.x + card.width / 2) / panelScale())}px`);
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

export function Tablet({
  pb,
  f,
  lean,
  picked,
  turn,
  over,
  onFind,
  onOpen,
  deeds,
}: {
  pb: PlayerBoard;
  f: Facts;
  lean: number;
  picked: boolean;
  /** It is their turn, among others. */
  turn: boolean;
  /** A card is held over them. */
  over: boolean;
  onFind(): void;
  onOpen(): void;
  /** What they can do where they stand, while they are picked. */
  deeds?: ReactNode;
}) {
  const sheet = heroSheet(pb.heroId, pb.homeKingdom);
  const glyphs = f.glyphs[pb.homeKingdom];
  return (
    <article
      className={`tablet k-${pb.homeKingdom}${picked ? ' is-picked' : ''}${turn ? ' is-turn' : ''}${over ? ' is-over' : ''}`}
      data-hero={pb.heroId}
      aria-current={turn || undefined}
      style={{ '--lean': lean, viewTransitionName: `hero-${pb.heroId}` } as CSSProperties}
      onPointerMove={tilt}
    >
      <div className="slab">
        <Odds pb={pb} f={f} />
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
              <strong style={{ '--letters': heroName(pb.heroId).length } as CSSProperties}>
                {heroName(pb.heroId)}
              </strong>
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
        {deeds}
        <p className="banner">{sheet.bannerAction}</p>
      </div>
      <div
        popover="auto"
        id={`kit-${pb.heroId}`}
        className="pop kit-list"
        role="group"
        aria-label={`What ${heroName(pb.heroId)} carries`}
      >
        <Strengths pb={pb} f={f} />
        <Carrying pb={pb} />
      </div>
    </article>
  );
}

/** Everything beside the open board: a click there puts the board away, or first whatever pop-up is over it. */
export function Beyond({ onClick }: { onClick(): void }) {
  const popup = useRef(false);
  return (
    <div
      className="beyond"
      onPointerDown={() => (popup.current = !!document.querySelector('[popover]:popover-open'))}
      onClick={() => popup.current || onClick()}
    />
  );
}

export function Codex({ pb, f, onClose }: { pb: PlayerBoard; f: Facts; onClose(): void }) {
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
      <Strengths pb={pb} f={f} />
      <h3 className="carrying-title">Carrying</h3>
      <Carrying pb={pb} />
      <PlayerBoardCard key={pb.heroId} pb={pb} update={(fn) => update(pb.heroId, fn)} />
    </section>
  );
}
