import { hookNumber } from "@cribbit/crib";

import type { HookFaceProps } from "../faceProps";
import { HookWiring } from "../HookWiring/HookWiring";

import "./letterboxFace.css";

/** The most letters drawn poking out of the mouth, however many wait. */
const mostShown = 3;

const waiting = (count: number | null): string => {
  if (count === null) {
    return "Not wired up yet";
  }

  return count === 0
    ? "No letters waiting"
    : `${count} ${count === 1 ? "letter" : "letters"} waiting`;
};

/**
 * A letterbox's front, as the one in the meadow: teal, with its terracotta
 * flag up while letters wait and a few envelopes poking out of its mouth,
 * and how many there are written on a label beneath.
 */
export const LetterboxFace = ({ row, askers, onAsk }: HookFaceProps) => {
  const count = row.value === null ? null : hookNumber(row.value);
  const shown = Math.min(count ?? 0, mostShown);

  return (
    <>
      <div className="letterbox-face" data-flag-up={shown > 0}>
        <div aria-hidden="true" className="letterbox-face__box">
          <span className="letterbox-face__flag" />
          <span className="letterbox-face__mouth">
            {Array.from({ length: shown }, (_, letter) => (
              <span className="letterbox-face__letter" key={letter} />
            ))}
          </span>
        </div>
        <p className="letterbox-face__label">
          <span className="letterbox-face__count">{waiting(count)}</span>
          {count === null && <span className="letterbox-face__hint">{row.hint}</span>}
        </p>
      </div>
      <div className="piece-card__wiring">
        <HookWiring askers={askers} onAsk={onAsk} row={row} />
      </div>
    </>
  );
};
