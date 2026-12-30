/**
 * The full per-hero tracker (PRD-03 FR-03.2–FR-03.6). A player-owned tracker: it stores
 * and displays values but enforces no rules. Pools are steppers; treasures, potions and corruptions
 * come from their decks (`DeckSection.tsx`); gear (≤6) and the open-ended quest items / companions are picked from the card
 * lists (`itemOptions.ts`); virtues are toggle tiles. What each says comes from `cardText.ts`.
 */
import { useState } from 'react';
import { glyphsFacing } from '@/lib/glyphs';
import { useSession, useTowerState } from '@/lib/hooks';
import { HERO_BY_ID } from '@/lib/udtData';
import {
  corruptionLoss,
  LIST_CAPS,
  treasureCap,
  isCorruptionLoss,
  withListAdded,
  withListRemoved,
  withResource,
  withVirtueSwapped,
  withVirtueGone,
  withVirtueToggled,
  type ListKey,
  type PlayerBoard,
  type VirtueTile,
  type ResourceKey,
} from '@/session';
import { cardText, heroSheet, swappedVirtue, virtuesOutside } from './cardText';
import { DeckSection } from './DeckSection';
import { GUILD_COMPANIONS, ITEM_OPTIONS, type ItemOption } from './itemOptions';

type Update = (fn: (pb: PlayerBoard) => PlayerBoard) => void;

function Stepper({
  label,
  value,
  onDelta,
}: {
  label: string;
  value: number;
  onDelta: (delta: number) => void;
}) {
  return (
    <div className="pb-stat">
      <span className="pb-stat-label">{label}</span>
      <div className="pb-stepper">
        <button onClick={() => onDelta(-1)} disabled={value <= 0} aria-label={`Decrease ${label}`}>
          −
        </button>
        <input
          className="pb-stat-value"
          type="number"
          min={0}
          aria-label={label}
          value={value}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const to = e.target.valueAsNumber;
            if (to >= 0) onDelta(Math.floor(to) - value);
          }}
        />
        <button onClick={() => onDelta(1)} aria-label={`Increase ${label}`}>
          +
        </button>
      </div>
    </div>
  );
}

function ListSection({
  list,
  label,
  items,
  cap,
  placeholder,
  options,
  allowDuplicates,
  onAdd,
  onRemove,
}: {
  list: ListKey;
  label: string;
  items: string[];
  cap?: number;
  placeholder: string;
  options: ItemOption[];
  /** Only for lists whose box has multiple copies of a card (quest items). */
  allowDuplicates?: boolean;
  onAdd: (label: string) => void;
  onRemove: (index: number) => void;
}) {
  const [draft, setDraft] = useState('');
  const full = cap !== undefined && items.length >= cap;
  // A card already on the board drops out of the picker — that's the gear rule ("one of
  // each of the 6 types") and the uniqueness of count-1 treasure/companion cards.
  const available = allowDuplicates ? options : options.filter((o) => !items.includes(o.value));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onAdd(draft);
    setDraft('');
  };
  return (
    <div className="pb-list">
      <div className="pb-list-head">
        <h4>{label}</h4>
        {cap !== undefined && (
          <span className="muted">
            {items.length}/{cap}
          </span>
        )}
      </div>
      {items.length > 0 && (
        <ul className="pb-chips">
          {items.map((it, i) => (
            <li className="pb-chip" key={`${it}-${i}`}>
              <span>
                {it}
                <small>{cardText(list, it)}</small>
              </span>
              <button onClick={() => onRemove(i)} aria-label={`Remove ${it}`}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {full ? (
        <p className="muted pb-list-full">At capacity.</p>
      ) : available.length === 0 ? (
        <p className="muted pb-list-full">All added.</p>
      ) : (
        <form className="pb-add" onSubmit={submit}>
          {/* Bare select, not wrapped in a <label>: .pb-add is a flex row of
              [field, button] and a wrapper would become the flex item. */}
          <select value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={placeholder}>
            <option value="">{placeholder}</option>
            {available.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <button type="submit" disabled={!draft}>
            Add
          </button>
          {draft && <small>{cardText(list, draft)}</small>}
        </form>
      )}
    </div>
  );
}

/** What's printed on every hero board. */
const REINFORCE = [
  ['Citadel', '1 potion', '5 spirit: 1 virtue'],
  ['Sanctuary', '1 spirit', '5 spirit: remove all your corruptions'],
  ['Village', '6 warriors', '1 spirit: 12 warriors'],
  ['Bazaar', '1 gear', '2 spirit: 1 treasure from the market'],
];

function TurnHelp({ alliances }: { alliances: boolean }) {
  return (
    <details>
      <summary>Your turn, and what buildings give</summary>
      <p className="pb-said">
        Start with your banner action. Then, in any order: move 3 (1 spirit doubles it), take one
        heroic action (cleanse, battle{alliances ? ', quest or influence' : ' or quest'}; gain 2
        spirit after it), and Reinforce once. End by dropping a skull.
      </p>
      {alliances && (
        <p className="pb-said">
          At a guild hall: the influence action gains 2 influence, and Reinforce can instead spend 5
          influence to raise the guild 1 rank.
        </p>
      )}
      <table className="pb-help">
        <thead>
          <tr>
            <th>Reinforce at</th>
            <th>Free</th>
            <th>Or spend</th>
          </tr>
        </thead>
        <tbody>
          {REINFORCE.map(([at, free, spend]) => (
            <tr key={at}>
              <th>{at}</th>
              <td>{free}</td>
              <td>{spend}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** The Cenotaph of the First Prophet's Reinforce: an inactive tile for one of a hero who isn't in the game. */
/** The Cenotaph takes an inactive virtue that's still in the game. */
const losable = (tile?: VirtueTile) => !!tile && !tile.active && !tile.gone;

function SwapVirtue({
  pb,
  names,
  update,
}: {
  pb: PlayerBoard;
  names: (string | undefined)[];
  update: Update;
}) {
  const outside = virtuesOutside(useSession().playerBoards);
  const [old, setOld] = useState('');
  const [picked, setPicked] = useState('');
  const gives = losable(pb.virtues.hero[Number(old)]) ? old : '';
  const gains = outside[picked === '' ? -1 : Number(picked)];
  return (
    <details className="pb-deck">
      <summary>Swap a virtue at the Cenotaph</summary>
      <div className="pb-add">
        <select value={gives} onChange={(e) => setOld(e.target.value)} aria-label="Virtue to lose">
          <option value="">Lose an inactive one…</option>
          {pb.virtues.hero.map(
            (tile, i) =>
              losable(tile) && (
                <option key={tile.id} value={i}>
                  {names[i]}
                </option>
              ),
          )}
        </select>
        <select
          value={gains ? picked : ''}
          onChange={(e) => setPicked(e.target.value)}
          aria-label="Virtue to gain"
        >
          <option value="">Gain…</option>
          {outside.map(({ from, hero, virtue }, i) => (
            <option key={`${from.heroId}-${from.tile}`} value={i}>
              {virtue.name} ({hero})
            </option>
          ))}
        </select>
        <button
          disabled={gives === '' || !gains}
          onClick={() => {
            update((b) => withVirtueSwapped(b, Number(gives), gains.from));
            setOld('');
            setPicked('');
          }}
        >
          Swap
        </button>
        {gains && <small>{gains.virtue.ability}</small>}
      </div>
    </details>
  );
}

function Virtue({
  tile,
  name,
  ability,
  which,
  update,
}: {
  tile: VirtueTile;
  name: string;
  ability?: string;
  which: 'kingdom' | number;
  update: Update;
}) {
  return (
    <div className="pb-virtue-slot">
      <button
        className={`pb-virtue${which === 'kingdom' ? ' pb-virtue-kingdom' : ''}${tile.active ? ' is-active' : ''}`}
        onClick={() => update((b) => withVirtueToggled(b, which))}
        aria-pressed={tile.active}
        disabled={tile.gone}
      >
        <span>{name}</span>
        <span className="pb-virtue-text">{ability}</span>
        <small>{tile.gone ? 'out of the game' : tile.active ? 'active' : 'inactive'}</small>
      </button>
      {(tile.active || tile.gone) && (
        <button
          className="pb-virtue-gone"
          onClick={() => update((b) => withVirtueGone(b, which))}
          aria-label={`${tile.gone ? 'Bring back' : 'Take out of the game:'} ${name}`}
        >
          {tile.gone ? 'Bring it back' : 'Out of the game'}
        </button>
      )}
    </div>
  );
}

export function PlayerBoardCard({ pb, update }: { pb: PlayerBoard; update: Update }) {
  const heroName = HERO_BY_ID[pb.heroId]?.name ?? pb.heroId;
  const { config, guilds } = useSession();
  const waiting = Object.values(guilds?.seats ?? {}).flatMap((s) => (s.fallen ? [] : s.companions));
  const { drumPositions, brokenSeals } = useTowerState();
  const glyphs = glyphsFacing(pb.homeKingdom, drumPositions, brokenSeals);
  const sporesInPlay = config.adversary === 'lingering-rot';
  const loss = corruptionLoss(pb.heroId);
  const last = loss === 3 ? '3rd' : '4th';
  const sheet = heroSheet(pb.heroId, pb.homeKingdom);
  const tiles = pb.virtues.hero.map((tile, i) => swappedVirtue(tile) ?? sheet.tiles[i]);
  const resource = (key: ResourceKey) => (delta: number) =>
    update((b) => withResource(b, key, delta));
  const listAdd = (key: ListKey) => (label: string) => update((b) => withListAdded(b, key, label));
  const listRemove = (key: ListKey) => (index: number) =>
    update((b) => withListRemoved(b, key, index));

  return (
    <div className="pb-card">
      <header className="pb-card-head">
        <h3>{heroName}</h3>
        <span className="muted">{pb.homeKingdom}</span>
      </header>

      <div className="pb-stats">
        <Stepper label="Warriors" value={pb.warriors} onDelta={resource('warriors')} />
        <Stepper label="Spirit" value={pb.spirit} onDelta={resource('spirit')} />
        {(sporesInPlay || Boolean(pb.spores)) && (
          <Stepper label="Spores" value={pb.spores ?? 0} onDelta={resource('spores')} />
        )}
        {(pb.companions.includes('Omar') || Boolean(pb.omarWarriors)) && (
          <Stepper
            label="Warriors on Omar’s card"
            value={pb.omarWarriors ?? 0}
            onDelta={resource('omarWarriors')}
          />
        )}
        {config.expansions.includes('covenant') && (
          <Stepper
            label="Blessings (+1 Wild each, lost at end of turn)"
            value={pb.blessings ?? 0}
            onDelta={resource('blessings')}
          />
        )}
      </div>

      {isCorruptionLoss(pb) ? (
        <p className="pb-banner pb-banner-danger">
          {last} corruption — this is a game loss (per the rules).
        </p>
      ) : pb.corruptions.length === loss - 1 ? (
        <p className="pb-banner pb-banner-warn">
          At {loss - 1} corruption — a {last} ends the game.
        </p>
      ) : null}

      {glyphs.length > 0 && (
        <p className="pb-banner pb-banner-warn">
          The tower shows {glyphs.join(' and ')} to your home kingdom: spend 1 spirit each time you
          take {glyphs.length > 1 ? 'either action' : 'that action'}.
        </p>
      )}

      <div className="pb-section">
        <TurnHelp alliances={!!guilds} />
        {sheet.bannerAction && (
          <p className="pb-said">
            <strong>Banner action</strong> {sheet.bannerAction}
          </p>
        )}
        <h4>Virtues</h4>
        {sheet.printed.map((v) => (
          <p className="pb-said" key={v.name}>
            <strong>{v.name}</strong> {v.ability}
          </p>
        ))}
        <div className="pb-virtues">
          {pb.virtues.hero.map((tile, i) => (
            <Virtue
              key={tile.id}
              tile={tile}
              name={tiles[i]?.name ?? `Virtue ${i + 1}`}
              ability={tiles[i]?.ability}
              which={i}
              update={update}
            />
          ))}
          <Virtue tile={pb.virtues.kingdom} {...sheet.kingdom} which="kingdom" update={update} />
        </div>
        {config.monuments?.some((m) => m.id === 'cenotaph-of-the-first-prophet') && (
          <SwapVirtue pb={pb} names={tiles.map((v) => v?.name)} update={update} />
        )}
      </div>

      {pb.heroId === 'reverent-astromancer' && (
        <ListSection
          list="spells"
          label="Prepared spells"
          items={pb.spells ?? []}
          placeholder="Prepare a spell…"
          options={ITEM_OPTIONS.spells}
          onAdd={listAdd('spells')}
          onRemove={listRemove('spells')}
        />
      )}
      <ListSection
        list="gear"
        label="Gear"
        items={pb.gear}
        cap={LIST_CAPS.gear}
        placeholder="Choose gear…"
        options={ITEM_OPTIONS.gear}
        onAdd={listAdd('gear')}
        onRemove={listRemove('gear')}
      />
      <DeckSection list="treasures" label="Treasures" cap={treasureCap(pb)} pb={pb} />
      <DeckSection list="potions" label="Potions" pb={pb} />
      <DeckSection list="corruptions" label="Corruptions" cap={loss - 1} pb={pb} />
      <ListSection
        list="questItems"
        label="Quest items"
        items={pb.questItems}
        placeholder="Choose a quest item…"
        options={ITEM_OPTIONS.questItems}
        // The box has 4 Amulets Of Hope, so a second copy is legitimate.
        allowDuplicates
        onAdd={listAdd('questItems')}
        onRemove={listRemove('questItems')}
      />
      <ListSection
        list="companions"
        label="Companions"
        items={pb.companions}
        placeholder="Choose a companion…"
        options={
          guilds
            ? [
                ...ITEM_OPTIONS.companions,
                ...GUILD_COMPANIONS.filter((c) => !waiting.includes(c.value)),
              ]
            : ITEM_OPTIONS.companions
        }
        onAdd={listAdd('companions')}
        onRemove={listRemove('companions')}
      />

      <p className="muted pb-ipnote">
        Card and virtue text © Restoration Games, used with permission.
      </p>
    </div>
  );
}
