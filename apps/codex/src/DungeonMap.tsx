import { useState, type ReactNode } from 'react';
import { DUNGEON_LAYOUT_BY_ID } from 'ultimatedarktowerdata';
import { dungeonMapUrls } from '@udtc/assets/dungeon-maps';

// Remembered, so it stays as you left it from one map to the next. Storage can be blocked: then
// it just starts on each time.
const KEY = 'codex:dungeon-rooms';
function readShown(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Marks every room over the picture inside it, with a switch to turn the marks off. */
export function RoomMarks({ id, children }: { id: string; children: ReactNode }) {
  const [shown, setShown] = useState(readShown);
  const toggle = () => {
    setShown(!shown);
    try {
      localStorage.setItem(KEY, shown ? 'off' : 'on');
    } catch {
      // Not remembered, still switched.
    }
  };
  return (
    <figure className="dungeon-map">
      <div className="map-frame">
        {children}
        {shown
          ? DUNGEON_LAYOUT_BY_ID[id].rooms.map(
              ({ col, row, end, box: [left, top, width, height] }) => (
                <span
                  key={`${col},${row}`}
                  className={end ? 'room end' : 'room'}
                  aria-hidden="true"
                  style={{
                    left: `${left * 100}%`,
                    top: `${top * 100}%`,
                    width: `${width * 100}%`,
                    height: `${height * 100}%`,
                  }}
                >
                  {col + 1}, {row + 1}
                </span>
              ),
            )
          : null}
      </div>
      <figcaption>
        <label>
          <input type="checkbox" checked={shown} onChange={toggle} /> Show room numbers
        </label>
        {shown ? (
          <span>
            Numbers are column, row. <span className="end-key">Gold</span> rooms can be the entrance
            or the exit: the app picks one of each at random.
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}

/** A dungeon's map, linked to its picture's own page. */
export function DungeonMap({ id }: { id: string }) {
  return (
    <RoomMarks id={id}>
      <a href={`#/art/dungeon-maps/${id}`}>
        <img
          src={dungeonMapUrls[id]}
          alt={`Map of ${DUNGEON_LAYOUT_BY_ID[id].name}`}
          width={1024}
          height={660}
        />
      </a>
    </RoomMarks>
  );
}
