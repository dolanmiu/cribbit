import { useState } from "react";

import { AcornIcon } from "../HudIcon";

import "./purse.css";

type PurseProps = {
  readonly acorns: number;
};

/** A rise in the crib's acorns, shown for a moment beside the count; `key` tells each apart. */
type Gain = {
  readonly by: number;
  readonly key: number;
};

/**
 * The crib's acorns, always in view on the tray, because seeing finished work
 * turn into something to spend is what earning them is for. When the count
 * rises, as a task is done or a piece put away, the rise floats up beside it.
 */
export const Purse = ({ acorns }: PurseProps) => {
  const [seen, setSeen] = useState(acorns);
  const [gain, setGain] = useState<Gain | null>(null);

  // Compared as it renders, so the rise shows in the same frame as the new count.
  if (acorns !== seen) {
    setSeen(acorns);
    setGain(acorns > seen ? { by: acorns - seen, key: (gain?.key ?? 0) + 1 } : null);
  }

  return (
    <p className="purse">
      <AcornIcon />
      <span className="purse__count">{acorns}</span>
      <span className="sr-only">{acorns === 1 ? " acorn" : " acorns"}</span>
      {gain !== null && (
        <span aria-hidden="true" className="purse__gain" key={gain.key}>
          +{gain.by}
        </span>
      )}
    </p>
  );
};
