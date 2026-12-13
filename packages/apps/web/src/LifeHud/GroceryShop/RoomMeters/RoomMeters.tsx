import type { CSSProperties } from "react";

import { keptIn, type RoomLine } from "../shopWords";

/** "Fridge 12 + 3 of 30", or that there's none to keep it in. */
const RoomMeter = ({ keeping, kept, adding, room }: RoomLine) => {
  const place = keptIn[keeping];
  const full = Math.min(1, room === 0 ? 0 : (kept + adding) / room);

  return (
    <li className="receipt__room" data-over={kept + adding > room ? "" : undefined}>
      <span className="receipt__room-name">{place}</span>
      {room === 0 ? (
        <span className="receipt__room-none">none yet</span>
      ) : (
        <>
          <meter
            aria-label={`${place}, ${kept + adding} of ${room} with the basket put away`}
            className="receipt__room-meter"
            max={room}
            min={0}
            style={{ "--full": full } as CSSProperties}
            value={Math.min(room, kept + adding)}
          />
          <span className="receipt__room-count">
            {kept + adding}/{room}
          </span>
        </>
      )}
    </li>
  );
};

/** How full the fridge, freezer and pantry would be with the basket put away, on the receipt. */
export const RoomMeters = ({ room }: { readonly room: readonly RoomLine[] }) => {
  return (
    <ul aria-label="Room at home" className="receipt__rooms">
      {room.map((line) => (
        <RoomMeter key={line.keeping} {...line} />
      ))}
    </ul>
  );
};
