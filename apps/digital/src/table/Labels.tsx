/** Words on the board: what a token is, and where the piece in hand would land. */
import { useEffect, useRef, useState } from 'react';
import { neighborsOf } from 'ultimatedarktowerboard';
import { markerLabel, markerName } from '@/features/board/markers';
import { foundationOf, OFFERINGS, offeringsFor } from '@/lib/monuments';
import type { Carried } from './carry';
import type { Facts } from './facts';
import type { Scene } from './scene';
import { Pin } from './spatial';

/** A token's name, and how far along a Monument's foundation is. */
function nameOf(f: Facts, marker: string): string {
  const name = markerLabel(marker) ?? markerName(marker);
  const site = foundationOf(marker);
  return site ? `${name} ${offeringsFor(f.board!, site)}/${OFFERINGS}` : name;
}

/** What each token on the board is, in letters that stay sharp at any distance. */
export function TokenNames({ f, scene }: { f: Facts; scene: Scene }) {
  // Those on one space share a label, a line each.
  const names: Record<string, string[]> = {};
  // A wasteland's own tile says so, and there can be eight.
  for (const t of Object.values(f.board?.tokens ?? {}))
    if (t.typeId === 'marker' && t.location && t.art !== 'wasteland')
      (names[t.location] ??= []).push(nameOf(f, t.art ?? t.id));
  return Object.entries(names).map(([location, all]) => (
    <Pin key={location} scene={scene} location={location} kind="marker" lift={-0.012}>
      <span className="token-name">{all.join('\n')}</span>
    </Pin>
  ));
}

/** The space under the piece in hand. It follows the pointer by itself, so that the table needn't redraw. */
export function CarryLabel({ held }: { held: Carried }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const follow = (e: PointerEvent) => {
      ref.current!.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    };
    window.addEventListener('pointermove', follow, true);
    return () => window.removeEventListener('pointermove', follow, true);
  }, []);
  const [start] = useState(held);
  const near = held.over && neighborsOf(held.from).includes(held.over);
  return (
    <div
      ref={ref}
      className={`carry${near ? ' near' : ''}`}
      style={{ transform: `translate(${start.x}px, ${start.y}px)` }}
    >
      <strong>{held.over ?? 'Off the board'}</strong>
      {held.over && (
        <small>
          {held.over === held.from ? 'put it back' : near ? 'next door' : 'further than one space'}
        </small>
      )}
    </div>
  );
}
