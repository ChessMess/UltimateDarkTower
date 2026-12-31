/**
 * The market. Closed, its cards lie at the table's edge, as in a deckbuilder: what's for sale is never
 * hidden. Open, they stand in front of the bazaar at reading size, with the heroes who may buy below them.
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as RPointerEvent,
} from 'react';
import { panelScale } from './phone';
import { heroName } from '@/features/board/boardData';
import { cardText } from '@/features/player-board/cardText';
import { DeckSection } from '@/features/player-board/DeckSection';
import { ITEM_OPTIONS } from '@/features/player-board/itemOptions';
import {
  chargesOn,
  clearMarket,
  gainCard,
  handCap,
  loseCard,
  removeCard,
  resizeMarket,
  returnCard,
  takeTreasure,
  TREASURE_PRICE,
  treasureCap,
  type DeckKey,
  type GameSession,
  type PlayerBoard,
} from '@/session';
import { useGameStore } from '@/state/gameStore';
import type { Facts } from './facts';
import { calm } from './scene';
import { Sigil } from './sigils';
import { play } from './sound';
import { FACES, gearCount, seated, type Face } from './treasures';
import './market.css';

export const openMarket = () => window.dispatchEvent(new Event('table:market'));

/** The bazaar a hero stands at, if it still stands. */
export const bazaarOf = (f: Facts, hero: string) =>
  f.buildings.find((b) => b.type === 'Bazaar' && !b.destroyed && b.name === f.where(hero));

const patch = (s: GameSession, hero: string, fn: (pb: PlayerBoard) => PlayerBoard) => ({
  ...s,
  playerBoards: s.playerBoards.map((b) => (b.heroId === hero ? fn(b) : b)),
});

/** The market's cards, each staying where it lies while others come and go. */
export function useSeats() {
  const { market } = useGameStore((s) => s.session.decks.treasures);
  const [seats, setSeats] = useState(market);
  const next = seated(seats, market);
  if (next.join('|') !== seats.join('|')) setSeats(next);
  return next;
}

function Emblem({ face, size }: { face: Face; size?: number }) {
  return (
    <svg className="emblem" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <path d={face.shape} />
    </svg>
  );
}
const kind = (face: Face) => `t-${(face.bonus?.type ?? 'none').toLowerCase()}`;
const bonusText = ({ bonus: b }: Face) => b && `+${b.count} ${b.type}`;

function CardFace({ face, start }: { face: Face; start?: number }) {
  return (
    <>
      <span className="art">
        <Emblem face={face} />
      </span>
      <strong className="title">{face.name}</strong>
      {face.rule && <span className="rule">{face.rule}</span>}
      <span className="facts">
        {face.bonus && (
          <span className="bonus">
            {bonusText(face)}
            {face.bonus.condition && <small> {face.bonus.condition}</small>}
          </span>
        )}
        {face.once && <span className="mark">One use</span>}
        {start !== undefined && (
          <span className="mark">
            {start} charge{start === 1 ? '' : 's'}
          </span>
        )}
      </span>
    </>
  );
}

// ── Closed: the row at the table's edge ────────────────────────────────────
export function Stall({ f, seats, onOpen }: { f: Facts; seats: string[]; onOpen(): void }) {
  const shopper = f.session.playerBoards.find((pb) => bazaarOf(f, pb.heroId));
  return (
    <aside className="stall" aria-label="Market">
      <button className="sign" onClick={onOpen} title="Open the market (K)">
        Market <kbd>K</kbd>
      </button>
      {shopper && <small className="at-bazaar">{heroName(shopper.heroId)} is at a bazaar</small>}
      {seats.map((name) => {
        const face = FACES.get(name);
        if (!face) return null;
        return (
          <button key={name} className={`ware ${kind(face)}`} onClick={onOpen}>
            <span>
              <strong>{name}</strong>
              <small>{bonusText(face) ?? (face.once ? 'One use' : 'Special')}</small>
            </span>
            <i>
              <Emblem face={face} size={30} />
            </i>
            <span className={`card peek ${kind(face)}`}>
              <CardFace face={face} />
            </span>
          </button>
        );
      })}
    </aside>
  );
}

// ── Open ───────────────────────────────────────────────────────────────────
/** Send a likeness of the card to the hero who took it. */
function fly(card: HTMLElement | null, hero: string) {
  const to = document.querySelector(`[data-hero="${hero}"]`)?.getBoundingClientRect();
  if (!card || !to || calm()) return;
  const from = card.getBoundingClientRect();
  const z = panelScale();
  const ghost = card.cloneNode(true) as HTMLElement;
  ghost.inert = true;
  ghost.className += ' ghost';
  Object.assign(ghost.style, {
    zoom: z,
    left: `${from.x / z}px`,
    top: `${from.y / z}px`,
    width: `${from.width / z}px`,
    height: `${from.height / z}px`,
    translate: 'none',
  });
  document.querySelector('.table')!.append(ghost);
  const x = (to.x + to.width / 2 - from.x - from.width / 2) / z;
  const y = (to.y + to.height / 2 - from.y - from.height / 2) / z;
  void ghost
    .animate(
      [
        { transform: 'none' },
        {
          transform: `translate(${x * 0.35}px, ${y * 0.2 - 50}px) scale(.8) rotate(-5deg)`,
          offset: 0.4,
        },
        { transform: `translate(${x}px, ${y}px) scale(.16) rotate(8deg)`, opacity: 0.2 },
      ],
      { duration: 620, easing: 'cubic-bezier(.5,0,.3,1)' },
    )
    .finished.finally(() => ghost.remove());
}

export function Market({
  f,
  seats,
  buyer,
  onBuyer,
  onOver,
  onClose,
}: {
  f: Facts;
  /** The cards, in the places they have at the table's edge too. */
  seats: string[];
  buyer: string;
  onBuyer(hero: string): void;
  /** The hero a card is held over. */
  onOver(hero: string | null): void;
  onClose(): void;
}) {
  const [shelf, setShelf] = useState<'treasures' | 'gear'>('treasures');
  // Buying is for a hero at a bazaar; a quest or an event gives a card for nothing. The players can say which it is.
  const [asked, setAsked] = useState<{ hero: string; pay: boolean } | null>(null);
  const [last, setLast] = useState<{
    text: string;
    before: GameSession;
    after: GameSession;
  } | null>(null);
  const root = useRef<HTMLElement>(null);
  const { decks, playerBoards } = f.session;
  const pb = playerBoards.find((b) => b.heroId === buyer) ?? playerBoards[0];
  const at = bazaarOf(f, pb.heroId);
  const pay = asked?.hero === pb.heroId ? asked.pay : !!at;
  const spirit = pb.spirit ?? 0;
  const cap = treasureCap(pb);
  const over = pb.treasures.length - cap;

  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    root.current?.focus();
    return () => from?.focus?.();
  }, []);

  /** One change that can be taken back, as long as the cards and boards are still as it left them. */
  const gone = useGameStore((s) => s.session.progress.gearGone) ?? [];
  const act = (text: string, fn: (s: GameSession) => GameSession) => {
    const { session: before, updateCards } = useGameStore.getState();
    let changed = false;
    updateCards((s) => {
      const out = fn(s);
      changed = out !== s;
      return out;
    });
    if (changed) setLast({ text, before, after: useGameStore.getState().session });
    return changed;
  };
  const canUndo =
    last && last.after.decks === decks && last.after.playerBoards === playerBoards ? last : null;
  const undo = () => {
    if (!canUndo) return;
    const { decks, playerBoards, progress } = canUndo.before;
    useGameStore.getState().updateCards((s) => ({
      ...s,
      decks,
      playerBoards,
      progress: { ...s.progress, gearGone: progress.gearGone },
    }));
    setLast(null);
    play('close', 0.4);
  };

  const take = (name: string, hero: string, el: HTMLElement | null) => {
    const who = playerBoards.find((b) => b.heroId === hero)!;
    // Dropped on another hero, it's theirs to pay for, or not, by where they stand.
    const cost = (hero === pb.heroId ? pay : !!bazaarOf(f, hero)) ? TREASURE_PRICE : 0;
    if ((who.spirit ?? 0) < cost) return onBuyer(hero);
    const done = act(`${heroName(hero)} ${cost ? 'bought' : 'took'} ${name}`, (s) =>
      takeTreasure(s, hero, name, cost),
    );
    if (!done) return;
    fly(el, hero);
    play('place', 0.6);
    onBuyer(hero);
  };
  const takeGear = (name: string, el: HTMLElement | null) => {
    if (
      act(`${heroName(pb.heroId)} took ${name}`, (s) =>
        patch(s, pb.heroId, (b) => ({ ...b, gear: [...b.gear, name] })),
      )
    ) {
      fly(el, pb.heroId);
      play('place', 0.6);
    }
  };
  const draw = (list: DeckKey, word: string) =>
    act(`${heroName(pb.heroId)} ${word}`, (s) => gainCard(s, list, pb.heroId)) && play('open', 0.6);

  // ── Drag a card onto a hero ──────────────────────────────────────────────
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    el: HTMLElement;
    hero: string | null;
    on: boolean;
  } | null>(null);
  const heroUnder = (x: number, y: number) =>
    document
      .elementsFromPoint(x, y)
      .map((e) => e.closest<HTMLElement>('[data-hero]')?.dataset.hero)
      .find(Boolean) ?? null;
  const letGo = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    d.el.classList.remove('is-held');
    d.el.style.translate = '';
    onOver(null);
  };
  const hold = (name: string) => ({
    onPointerDown: (e: RPointerEvent<HTMLElement>) => {
      if (e.button || (e.target as HTMLElement).closest('button')) return;
      // A second finger doesn't take over from the first.
      if (drag.current) return;
      drag.current = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        el: e.currentTarget,
        hero: null,
        on: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: RPointerEvent<HTMLElement>) => {
      const d = drag.current;
      const box = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty('--px', String((e.clientX - box.x) / box.width));
      e.currentTarget.style.setProperty('--py', String((e.clientY - box.y) / box.height));
      if (d?.id !== e.pointerId) return;
      const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
      if (!d.on && Math.hypot(dx, dy) < 6) return;
      d.on = true;
      d.el.classList.add('is-held');
      d.el.style.translate = `${dx / panelScale()}px ${dy / panelScale()}px`;
      const hero = heroUnder(e.clientX, e.clientY);
      if (hero !== d.hero) onOver((d.hero = hero));
    },
    onPointerUp: (e: RPointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (d?.id !== e.pointerId) return;
      if (d.on && d.hero) take(name, d.hero, d.el);
      letGo();
    },
    onPointerCancel: (e: RPointerEvent<HTMLElement>) => {
      if (drag.current?.id === e.pointerId) letGo();
    },
  });

  const n = shelf === 'gear' ? ITEM_OPTIONS.gear.length : Math.max(seats.length, 3);
  return (
    <section
      ref={root}
      tabIndex={-1}
      className={`market k-${pb.homeKingdom}`}
      role="dialog"
      aria-label="The market"
      style={{ '--n': n } as CSSProperties}
    >
      <header>
        <h2>The market</h2>
        <div className="tabs" role="group" aria-label="What to look at">
          <button aria-pressed={shelf === 'treasures'} onClick={() => setShelf('treasures')}>
            Treasures
          </button>
          <button aria-pressed={shelf === 'gear'} onClick={() => setShelf('gear')}>
            Gear
          </button>
        </div>
        {shelf === 'treasures' && (
          <div className="tabs room" role="group" aria-label="How many the market holds">
            <button
              onClick={() => act('The market shrank', (s) => resizeMarket(s, -1))}
              disabled={decks.treasures.size === 0}
              aria-label="One card fewer in the market"
            >
              −
            </button>
            <span>Holds {decks.treasures.size}</span>
            <button
              onClick={() => act('The market grew', (s) => resizeMarket(s, 1))}
              aria-label="One card more in the market"
            >
              +
            </button>
            {decks.treasures.market.length > 0 && (
              <button
                onClick={() => act('The market was cleared', clearMarket)}
                title="The cards go under the deck, and none replace them"
              >
                Empty it
              </button>
            )}
          </div>
        )}
        <p className="credit">Card text © Restoration Games, used with permission.</p>
        <p className="undo" role="status">
          {canUndo && (
            <>
              {canUndo.text}. <button onClick={undo}>Undo</button>
            </>
          )}
        </p>
        <button popoverTarget="market-decks">Find a card…</button>
        <button onClick={onClose}>
          Back to the table <kbd>Esc</kbd>
        </button>
      </header>

      <ul className="row" key={shelf}>
        {shelf === 'treasures' &&
          seats.map((name, i) => {
            const face = FACES.get(name);
            if (!face) return null;
            const same = pb.treasures.filter((t) => {
              const held = FACES.get(t);
              return (
                face.bonus && !face.burst && !held?.burst && held?.bonus?.type === face.bonus.type
              );
            });
            const short = pay && spirit < TREASURE_PRICE;
            return (
              <li key={name} style={{ '--i': i } as CSSProperties}>
                <article className={`card ${kind(face)}`} data-card={name} {...hold(name)}>
                  <CardFace face={face} start={chargesOn(pb, name)} />
                </article>
                <button
                  className="buy"
                  disabled={short}
                  onClick={(e) =>
                    take(name, pb.heroId, e.currentTarget.parentElement!.querySelector('article'))
                  }
                >
                  {short
                    ? `Needs ${TREASURE_PRICE} spirit`
                    : pay
                      ? `Buy for ${TREASURE_PRICE} spirit`
                      : 'Take it'}
                </button>
                <p className="fits">
                  {same.length > 0 && `Adds to ${same.join(' and ')}`}
                  <button
                    onClick={() =>
                      act(`${name} went to the bottom`, (s) => returnCard(s, 'treasures', name)) &&
                      play('close', 0.4)
                    }
                    aria-label={`Put ${name} on the bottom of the deck`}
                  >
                    To the bottom
                  </button>
                  <button
                    onClick={() =>
                      act(`${name} left the game`, (s) => removeCard(s, 'treasures', name)) &&
                      play('close', 0.4)
                    }
                    aria-label={`Remove ${name} from the game`}
                  >
                    Out of the game
                  </button>
                </p>
              </li>
            );
          })}
        {shelf === 'treasures' && seats.length === 0 && (
          <li className="none">The market is empty.</li>
        )}
        {shelf === 'gear' &&
          ITEM_OPTIONS.gear.map(({ value: name }, i) => {
            const face = FACES.get(name);
            if (!face) return null;
            const out = gone.includes(name);
            const left = out
              ? 0
              : gearCount(name) - playerBoards.filter((b) => b.gear.includes(name)).length;
            const has = pb.gear.includes(name);
            return (
              <li key={name} style={{ '--i': i } as CSSProperties}>
                <article className={`card ${kind(face)}`}>
                  <CardFace face={face} />
                </article>
                <button
                  className="buy"
                  disabled={has || left <= 0}
                  onClick={(e) =>
                    takeGear(name, e.currentTarget.parentElement!.querySelector('article'))
                  }
                >
                  {has ? 'Has one' : out ? 'Out of the game' : left <= 0 ? 'None left' : 'Take it'}
                </button>
                <p className="fits">
                  {!out && `${left} left`}
                  <button
                    onClick={() =>
                      act(`${name} ${out ? 'came back' : 'left the game'}`, (s) => ({
                        ...s,
                        progress: {
                          ...s.progress,
                          gearGone: out ? gone.filter((g) => g !== name) : [...gone, name],
                        },
                      })) && play('close', 0.4)
                    }
                    aria-label={`${out ? 'Bring back' : 'Remove'} the pile of ${name}`}
                  >
                    {out ? 'Bring it back' : 'Out of the game'}
                  </button>
                </p>
              </li>
            );
          })}
      </ul>

      <div className="under">
        <div className="owner">
          <Sigil hero={pb.heroId} kingdom={pb.homeKingdom} size={52} />
          <span>
            <strong>{heroName(pb.heroId)}</strong>
            <small>
              {at ? `At ${at.name}’s bazaar` : 'Not at a bazaar'}, {spirit} spirit
            </small>
          </span>
          {shelf === 'treasures' && (
            <span className="tabs" role="group" aria-label="How they get it">
              <button aria-pressed={pay} onClick={() => setAsked({ hero: pb.heroId, pay: true })}>
                Buy, {TREASURE_PRICE} spirit
              </button>
              <button aria-pressed={!pay} onClick={() => setAsked({ hero: pb.heroId, pay: false })}>
                Free, as a reward
              </button>
            </span>
          )}
        </div>
        <div className="holds">
          <h3>
            Treasures held{' '}
            <b className={over > 0 ? 'is-over' : ''}>
              {pb.treasures.length} of {cap}
            </b>
            {over > 0 && <em>Lose {over === 1 ? 'one' : over}</em>}
          </h3>
          <ul>
            {pb.treasures.map((name, i) => {
              const face = FACES.get(name);
              return (
                <li key={`${name}-${i}`} className={face && kind(face)}>
                  {face && <Emblem face={face} size={26} />}
                  <span>
                    <strong>{name}</strong>
                    <small>
                      {face?.rule} {face && face.bonus && <b>{bonusText(face)}</b>}{' '}
                      {face?.bonus?.condition}
                    </small>
                  </span>
                  <button
                    onClick={() =>
                      act(`${heroName(pb.heroId)} gave up ${name}`, (s) =>
                        loseCard(s, 'treasures', pb.heroId, i),
                      )
                    }
                    aria-label={`Spend or lose ${name}`}
                    title="Spend or lose: to the bottom of the deck"
                  >
                    ✕
                  </button>
                </li>
              );
            })}
            {pb.treasures.length === 0 && <li className="none">None yet</li>}
          </ul>
          <p className="also">
            {(
              [
                ['Gear', 'gear', pb.gear],
                ['Potions', 'potions', pb.potions],
                ['Corruptions', 'corruptions', pb.corruptions],
              ] as const
            ).map(([label, list, cards]) => (
              <span key={label}>
                <b>{label}</b>{' '}
                {cards.length
                  ? cards.map((c, i) => (
                      <abbr key={`${c}-${i}`} title={cardText(list, c)}>
                        {c}
                        {i < cards.length - 1 ? ', ' : ''}
                      </abbr>
                    ))
                  : 'none'}
              </span>
            ))}
          </p>
        </div>
        <div className="piles">
          <button
            className="pile"
            disabled={!decks.treasures.draw.length}
            onClick={() => draw('treasures', 'took the top treasure')}
          >
            <i />
            <strong>Treasures</strong>
            <small>{decks.treasures.draw.length} left. Take the top one</small>
          </button>
          <button
            className="pile p-potion"
            disabled={!decks.potions.draw.length}
            onClick={() => draw('potions', 'drew a potion')}
          >
            <i />
            <strong>Potions</strong>
            <small>{decks.potions.draw.length} left. Draw one</small>
          </button>
          <button
            className="pile p-corrupt"
            disabled={
              !decks.corruptions.draw.length ||
              pb.corruptions.length >= handCap('corruptions', pb.heroId)
            }
            onClick={() => draw('corruptions', 'gained a corruption')}
          >
            <i />
            <strong>Corruptions</strong>
            <small>{decks.corruptions.draw.length} left. Gain one</small>
          </button>
        </div>
      </div>

      <div popover="auto" id="market-decks" className="pop">
        {(['treasures', 'potions', 'corruptions'] as const).map((list) => (
          <DeckSection key={list} list={list} pb={pb} label={`${heroName(pb.heroId)}’s ${list}`} />
        ))}
      </div>
    </section>
  );
}
