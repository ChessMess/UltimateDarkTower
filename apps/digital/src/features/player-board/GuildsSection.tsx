/** Alliances: the influence all heroes share, and each guild's rank and companions. The players pay the costs. */
import { useState } from 'react';
import { buildingAt } from 'ultimatedarktowerboard';
import { useBoardState, useCardsAction, useSession } from '@/lib/hooks';
import { HERO_BY_ID } from '@/lib/udtData';
import {
  addInfluence,
  changeRank,
  companionWaiting,
  effectsOf,
  GUILDS,
  hallOf,
  monthEndInfluence,
  recruit,
  setFallen,
  setSide,
  TOP_RANK,
  type GuildId,
} from '@/session';
import { cardText, spellOut } from './cardText';

const heroName = (id: string) => HERO_BY_ID[id]?.name ?? id;

function Guild({ id, name }: { id: GuildId; name: string }) {
  const { guilds, playerBoards } = useSession();
  const board = useBoardState();
  const change = useCardsAction();
  const [picked, setPicked] = useState('');
  const seat = guilds!.seats[id];
  const hall = hallOf(id, seat);
  const waiting = companionWaiting(seat);
  const effects = effectsOf(id, seat).map(spellOut);
  const heroId = playerBoards.some((pb) => pb.heroId === picked) ? picked : playerBoards[0]?.heroId;
  return (
    <li className="pb-guild">
      <div className="stat">
        <span className="stat-label">
          <strong>{name}</strong>
          <small>
            {seat.kingdom}: {hall}
          </small>
        </span>
        <button
          disabled={seat.rank <= 1}
          onClick={() => change((s) => changeRank(s, id, -1))}
          aria-label={`Lower the ${name}`}
        >
          −
        </button>
        <span className="stat-value">rank {seat.rank}</span>
        <button
          disabled={seat.fallen || seat.rank >= TOP_RANK}
          onClick={() => change((s) => changeRank(s, id, 1))}
          aria-label={`Raise the ${name}`}
        >
          +
        </button>
      </div>
      <p className="pb-said">
        <strong>Heroes in the {seat.kingdom}:</strong> {effects[seat.rank - 1]}
      </p>
      {seat.fallen ? (
        <p className="pb-said">
          Its hall fell: this guild can’t rise again.{' '}
          <button onClick={() => change((s) => setFallen(s, id, false))}>Undo</button>
        </p>
      ) : (
        board &&
        buildingAt(board, hall).destroyed && (
          <p className="pb-banner pb-banner-warn">
            {hall} is destroyed: this guild drops to rank 1 for good, and its companions leave.{' '}
            <button onClick={() => change((s) => setFallen(s, id, true))}>Do that</button>
          </p>
        )
      )}
      {waiting && (
        <div className="pb-add">
          <span>{waiting} joins</span>
          <select
            value={heroId}
            onChange={(e) => setPicked(e.target.value)}
            aria-label={`Who ${waiting} joins`}
          >
            {playerBoards.map((pb) => (
              <option key={pb.heroId} value={pb.heroId}>
                {heroName(pb.heroId)}
              </option>
            ))}
          </select>
          <button onClick={() => change((s) => recruit(s, id, heroId))}>Recruit</button>
          <small>Recruit them in the app too.</small>
        </div>
      )}
      <details>
        <summary>Ranks, companions and board side</summary>
        <label className="pb-said">
          Board side{' '}
          <select
            value={seat.side ?? 'A'}
            onChange={(e) => change((s) => setSide(s, id, e.target.value as 'A' | 'B'))}
            aria-label={`Board side for the ${name}`}
          >
            <option value="A">A (easier)</option>
            <option value="B">B (harder)</option>
          </select>
        </label>
        {effects.map((text, i) => (
          <p className="pb-said" key={text}>
            <strong>Rank {i + 1}</strong> {text}
          </p>
        ))}
        {!seat.fallen &&
          seat.companions.map((c, i) => (
            <p className="pb-said" key={i}>
              <strong>Companion at {i + 2}</strong>{' '}
              {c ? `${c}: ${cardText('companions', c)}` : 'recruited'}
            </p>
          ))}
        <p className="pb-said">
          {!seat.fallen && 'A rise past 4 gives every hero in this kingdom 2 spirit instead. '}A
          drop below 1 costs each of them 2 spirit, or a corruption too if they can’t pay it all.
        </p>
      </details>
    </li>
  );
}

export function GuildsSection() {
  const { guilds } = useSession();
  const board = useBoardState();
  const change = useCardsAction();
  if (!guilds) return null;
  const add = (n: number) => change((s) => addInfluence(s, n));
  const gain = board ? monthEndInfluence(board) : 0;
  return (
    <div className="pb-section">
      <div className="stat">
        <span className="stat-label">
          <strong>Influence</strong>
          <small>shared by all heroes</small>
        </span>
        <button disabled={!guilds.influence} onClick={() => add(-1)} aria-label="Spend 1 influence">
          −
        </button>
        <span className="stat-value">{guilds.influence}</span>
        <button onClick={() => add(1)} aria-label="Gain 1 influence">
          +
        </button>
      </div>
      <div className="board-detail-actions">
        <button onClick={() => add(2)}>+2: influence action</button>
        <button disabled={guilds.influence < 5} onClick={() => add(-5)}>
          −5: raise a guild
        </button>
        <button onClick={() => add(gain)} title="1 for each standing building with no skulls">
          +{gain}: month’s end
        </button>
      </div>
      <details open>
        <summary>Guilds</summary>
        <ul className="pb-guilds">
          {GUILDS.map(({ id, name }) => (
            <Guild key={id} id={id} name={name} />
          ))}
        </ul>
      </details>
    </div>
  );
}
