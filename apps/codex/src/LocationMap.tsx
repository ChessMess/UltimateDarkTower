import { BOARD_MAP_PIECES } from 'ultimatedarktowerdata';
import { boardMapPieceUrls, boardMapWhole } from '@udtc/assets/board-map';

/** The board with one location lit, linked to that piece's own page. */
export function LocationMap({ name }: { name: string }) {
  const { id, box } = BOARD_MAP_PIECES[name];
  const [left, top, width, height] = box.map((n) => `${n * 100}%`);
  return (
    <figure className="location-map">
      <a href={`#/art/board-map/${id}`}>
        <img src={boardMapWhole} alt={`${name} on the board`} width={2048} height={2048} />
        <img src={boardMapPieceUrls[id]} alt="" style={{ left, top, width, height }} />
      </a>
      <figcaption>The official app&rsquo;s map, north at the top.</figcaption>
    </figure>
  );
}
