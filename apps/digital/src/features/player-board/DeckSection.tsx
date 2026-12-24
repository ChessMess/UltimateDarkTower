/** A hero's cards from one of the shuffled decks, and the ways to gain, spend and lose them. */
import { useState } from 'react';
import { useCardsAction, usePlayerBoardAction, useSession } from '@/lib/hooks';
import {
  chargesOn,
  gainCard,
  handCap,
  loseCard,
  removeCard,
  resizeMarket,
  returnCard,
  withCharges,
  type DeckKey,
  type PlayerBoard,
} from '@/session';
import { cardText } from './cardText';

const ONE: Record<DeckKey, string> = {
  treasures: 'treasure',
  potions: 'potion',
  corruptions: 'corruption',
};

function Card({
  list,
  name,
  children,
}: {
  list: DeckKey;
  name: string;
  children: React.ReactNode;
}) {
  return (
    <li className="pb-chip">
      <span>
        {name}
        <small>{cardText(list, name)}</small>
      </span>
      {children}
    </li>
  );
}

function Charges({ pb, name }: { pb: PlayerBoard; name: string }) {
  const update = usePlayerBoardAction();
  const n = chargesOn(pb, name);
  if (n === undefined) return null;
  const add = (delta: number) => update(pb.heroId, (b) => withCharges(b, name, delta));
  return (
    <span className="pb-card-actions pb-charges">
      <span>Charges</span>
      <button onClick={() => add(-1)} disabled={n <= 0} aria-label={`Spend a charge of ${name}`}>
        −
      </button>
      <strong>{n}</strong>
      <button onClick={() => add(1)} aria-label={`Add a charge to ${name}`}>
        +
      </button>
    </span>
  );
}

export function DeckSection({
  list,
  label,
  cap,
  pb,
}: {
  list: DeckKey;
  label: string;
  cap?: number;
  pb: PlayerBoard;
}) {
  const deck = useSession().decks[list];
  const change = useCardsAction();
  const [picked, setPicked] = useState('');
  const hand = pb[list];
  const full = hand.length >= handCap(list, pb.heroId);
  const over = deck.market.length - deck.size;
  // By name, so it doesn't give away the deck's order.
  const known = [...new Set([...deck.market, ...deck.draw])].sort();
  const card = known.includes(picked) ? picked : '';
  const gain = (name?: string) => change((s) => gainCard(s, list, pb.heroId, name));

  return (
    <div className="pb-list">
      <div className="pb-list-head">
        <h4>{label}</h4>
        <span className="muted">{cap ? `${hand.length}/${cap}` : hand.length}</span>
      </div>
      {hand.length > 0 && (
        <ul className="pb-chips">
          {hand.map((name, i) => (
            <Card key={`${name}-${i}`} list={list} name={name}>
              {list === 'treasures' && <Charges pb={pb} name={name} />}
              <button
                onClick={() => change((s) => loseCard(s, list, pb.heroId, i))}
                title="To the bottom of the deck"
                aria-label={`${list === 'corruptions' ? 'Remove' : 'Spend or lose'} ${name}`}
              >
                ✕
              </button>
            </Card>
          ))}
        </ul>
      )}

      {(deck.market.length > 0 || list === 'treasures') && (
        <>
          <h5 className="pb-market-head">Market</h5>
          {over > 0 && (
            <p className="muted pb-list-full">
              {over} too many: put {over === 1 ? 'one' : over} on the bottom, or remove{' '}
              {over === 1 ? 'it' : 'them'} below.
            </p>
          )}
          <ul className="pb-chips pb-market">
            {deck.market.map((name) => (
              <Card key={name} list={list} name={name}>
                <span className="pb-card-actions">
                  <button onClick={() => gain(name)} disabled={full} aria-label={`Take ${name}`}>
                    Take
                  </button>
                  <button
                    onClick={() => change((s) => returnCard(s, list, name))}
                    title="To the bottom of the deck"
                    aria-label={`Put ${name} on the bottom of the deck`}
                  >
                    Bottom
                  </button>
                </span>
              </Card>
            ))}
          </ul>
        </>
      )}

      {list === 'treasures' && cap && hand.length > cap && (
        <p className="pb-banner pb-banner-warn">
          Over {cap}: lose {hand.length - cap === 1 ? 'one' : hand.length - cap}.
        </p>
      )}
      <div className="pb-add">
        <button onClick={() => gain()} disabled={full || deck.draw.length === 0}>
          {list === 'corruptions' ? 'Gain a corruption' : 'Take the top card'}
        </button>
      </div>
      <details className="pb-deck">
        <summary>Find or remove a {ONE[list]}</summary>
        <div className="pb-add">
          <select
            value={card}
            onChange={(e) => setPicked(e.target.value)}
            aria-label={`Find a ${ONE[list]}`}
          >
            <option value="">{known.length ? 'Choose…' : 'None left'}</option>
            {known.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <button onClick={() => gain(card)} disabled={!card || full}>
            Take
          </button>
          <button
            onClick={() => change((s) => removeCard(s, list, card))}
            disabled={!card}
            title="Out of the game for good"
          >
            Remove from game
          </button>
          {card && <small>{cardText(list, card)}</small>}
        </div>
        <div className="pb-add">
          <button
            onClick={() => change((s) => removeCard(s, list))}
            disabled={deck.draw.length === 0}
            title="Out of the game for good, unseen"
          >
            Remove the top card from game
          </button>
        </div>
        {list === 'treasures' && (
          <div className="pb-add">
            <span>Market size: {deck.size}</span>
            <button
              onClick={() => change((s) => resizeMarket(s, -1))}
              disabled={deck.size === 0}
              aria-label="Shrink the market"
            >
              −
            </button>
            <button
              onClick={() => change((s) => resizeMarket(s, 1))}
              aria-label="Enlarge the market"
            >
              +
            </button>
          </div>
        )}
      </details>
    </div>
  );
}
