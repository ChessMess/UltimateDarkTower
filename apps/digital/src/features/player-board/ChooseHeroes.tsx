/** A companion app's new game knows everything but this: who plays, and from which kingdoms. */
import { useState } from 'react';
import { useSession } from '@/lib/hooks';
import { heroesIn, type GameConfig, type Kingdom } from '@/session';
import { useGameStore } from '@/state/gameStore';
import { heroSheet } from './cardText';

const KINGDOMS: Kingdom[] = ['north', 'east', 'south', 'west'];

export function ChooseHeroes({ count }: { count: number }) {
  const chooseHeroes = useGameStore((s) => s.chooseHeroes);
  const choices = heroesIn(useSession().config.expansions);
  const [heroes, setHeroes] = useState<GameConfig['heroes']>(() =>
    Array.from({ length: count }, (_, i) => ({
      heroId: choices[i].id,
      homeKingdom: KINGDOMS[i],
    })),
  );
  const change = (i: number, patch: Partial<GameConfig['heroes'][number]>) =>
    setHeroes(heroes.map((h, j) => (j === i ? { ...h, ...patch } : h)));
  const twice = (key: 'heroId' | 'homeKingdom') => new Set(heroes.map((h) => h[key])).size < count;
  const error = twice('heroId')
    ? 'Each hero can only be played once.'
    : twice('homeKingdom')
      ? 'Each hero needs their own home kingdom.'
      : '';

  return (
    <section className="panel choose-heroes">
      <h2>Choose your heroes</h2>
      <p className="muted">Your app has set up the rest. Each hero starts on their Citadel.</p>
      {heroes.map((h, i) => (
        <div className="wizard-hero" key={i}>
          <label>
            Hero {i + 1}
            <select value={h.heroId} onChange={(e) => change(i, { heroId: e.target.value })}>
              {choices.map((hero) => (
                <option key={hero.id} value={hero.id}>
                  {hero.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Home kingdom
            <select
              value={h.homeKingdom}
              onChange={(e) => change(i, { homeKingdom: e.target.value as Kingdom })}
            >
              {KINGDOMS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <WhoIs {...h} />
        </div>
      ))}
      {error && <p className="wizard-error">{error}</p>}
      <button className="tower-drop" disabled={Boolean(error)} onClick={() => chooseHeroes(heroes)}>
        Place heroes
      </button>
    </section>
  );
}

/** What a hero brings from the first turn, to choose by. */
function WhoIs({ heroId, homeKingdom }: GameConfig['heroes'][number]) {
  const { bannerAction, printed, kingdom } = heroSheet(heroId, homeKingdom);
  return (
    <p className="who-is">
      <strong>Banner:</strong> {bannerAction}
      {[...printed, kingdom].map((v) => (
        <span key={v.name}>
          <strong>{v.name}:</strong> {v.ability}
        </span>
      ))}
    </p>
  );
}
