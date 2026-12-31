import { hookNumber } from "@punktown/crib";

import type { HookFaceProps } from "../faceProps";
import { HookWiring } from "../HookWiring/HookWiring";

import "./letterboxFace.css";

const waiting = (count: number | null): string => {
  if (count === null) {
    return "Not wired up yet";
  }

  return count === 0
    ? "No letters waiting"
    : `${count} ${count === 1 ? "letter" : "letters"} waiting`;
};

/** A letterbox's letters, counted: what its raised flag says in the meadow. */
export const LetterboxFace = ({ row, askers, onAsk }: HookFaceProps) => {
  const count = row.value === null ? null : hookNumber(row.value);

  return (
    <>
      <p className="letterbox-face">
        <span className="letterbox-face__count">{waiting(count)}</span>
        {count === null && <span className="letterbox-face__hint">{row.hint}</span>}
      </p>
      <div className="piece-card__wiring">
        <HookWiring askers={askers} onAsk={onAsk} row={row} />
      </div>
    </>
  );
};
