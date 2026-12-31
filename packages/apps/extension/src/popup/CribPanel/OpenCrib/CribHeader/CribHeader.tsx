import { useId } from "react";

import type { CribListing } from "@punktown/crib/firestore";

type CribHeaderProps = {
  readonly cribs: readonly CribListing[];
  readonly cribId: string;
  readonly onChoose: (cribId: string) => void;
  /** How many critters are waiting on someone, or `null` before the crib has loaded. */
  readonly waiting: number | null;
};

/** Whose a crib is, as the meadow's list of cribs says it. */
const whose = (crib: CribListing): string => {
  return crib.role === "owner" ? "Yours" : `${crib.ownerName}'s`;
};

/** How many are waiting, in words, or nothing before the crib has loaded. */
const waitingLine = (waiting: number | null): string => {
  if (waiting === null) {
    return "";
  }

  return waiting === 0 ? "Nobody's waiting on you" : `${waiting} waiting on you`;
};

/**
 * The crib's name, and how many of its critters wait on an answer. Someone in
 * several cribs picks another here: every crib can share the first one's
 * default name, so each says whose it is too.
 */
export const CribHeader = ({ cribs, cribId, onChoose, waiting }: CribHeaderProps) => {
  const switchId = useId();
  const shown = cribs.find((crib) => crib.cribId === cribId);

  return (
    <header className="crib-header">
      {cribs.length > 1 ? (
        <>
          <label className="sr-only" htmlFor={switchId}>
            Crib
          </label>
          <select
            className="crib-header__switch"
            id={switchId}
            onChange={(event) => onChoose(event.target.value)}
            value={cribId}
          >
            {cribs.map((crib) => (
              <option key={crib.cribId} value={crib.cribId}>
                {crib.name} · {whose(crib)}
              </option>
            ))}
          </select>
        </>
      ) : (
        <h1 className="crib-header__name">{shown?.name}</h1>
      )}
      <p className="crib-header__waiting" data-waiting={waiting !== null && waiting > 0}>
        {waitingLine(waiting)}
      </p>
    </header>
  );
};
