/** A visit to the market: who is buying, and the view before and after. */
import { useEffect, useRef, useState } from 'react';
import { HOME, type Camera } from './camera';
import type { Facts } from './facts';
import { bazaarOf } from './Market';
import type { Scene, Shot } from './scene';
import { play } from './sound';

export function useMarketVisit({
  f,
  scene,
  camera,
  picked,
  onOpen,
}: {
  f: Facts;
  /** Once it's drawn. The market works without it. */
  scene: Scene | null;
  camera: Camera;
  picked: { id: string } | null;
  /** Clears away what's open or picked, before the market is. */
  onOpen(): void;
}) {
  const heroes = f.session.playerBoards;
  /** Who is at the market, and the hero a card is held over. */
  const [buyer, setBuyer] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  /** From the first visit on, the controls come straight back: their slow entrance is for the page's arrival. */
  const [shopped, setShopped] = useState(false);
  /** Your view before the market. */
  const before = useRef<Shot | null>(null);
  // Known at once: a second press may come before the next drawing.
  const inside = useRef(false);

  const enter = (hero?: string) => {
    if (!heroes.length || inside.current) return;
    const who =
      hero ??
      heroes.find((pb) => pb.heroId === picked?.id)?.heroId ??
      heroes.find((pb) => bazaarOf(f, pb.heroId))?.heroId ??
      heroes[0].heroId;
    onOpen();
    before.current = scene && (picked ? { ...scene.home(), ...HOME } : camera.seat());
    camera.stopTour();
    // Behind the cards stands a bazaar: theirs, or the nearest to their home.
    const home = heroes.find((pb) => pb.heroId === who)!.homeKingdom;
    const stands = f.buildings.filter((b) => b.type === 'Bazaar' && !b.destroyed);
    const place = bazaarOf(f, who) ?? stands.find((b) => b.kingdom === home) ?? stands[0];
    const shot = place && scene?.close(place.name, 0.8);
    if (shot) void scene!.fly({ ...shot, el: 0.24 }, 1.3);
    inside.current = true;
    camera.park(true);
    setBuyer(who);
    setShopped(true);
    play('open', 0.6);
  };
  const leave = () => {
    inside.current = false;
    camera.park(false);
    setBuyer(null);
    setOver(null);
    play('close', 0.5);
    if (scene && before.current) void scene.fly(before.current, 1.2);
  };
  useEffect(() => {
    const open = () => enter();
    window.addEventListener('table:market', open);
    return () => window.removeEventListener('table:market', open);
  });

  // Another game was loaded behind the open market.
  const shopper = heroes.some((pb) => pb.heroId === buyer) ? buyer : null;
  const evicted = !!buyer && !shopper;
  useEffect(() => {
    if (evicted) setTimeout(leave);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evicted]);

  return { buyer, setBuyer, shopper, over, setOver, shopped, enter, leave };
}
