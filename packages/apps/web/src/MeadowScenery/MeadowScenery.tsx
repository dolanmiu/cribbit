import { memo } from "react";

import type { Town } from "@punktown/crib/ground";

import { Daylight } from "./Daylight/Daylight";
import { Gulls } from "./Gulls/Gulls";

type MeadowSceneryProps = {
  /** The crib owner's time zone, whose day the light follows; `null` for this computer's own. */
  readonly timeZone: string | null;
  /** What's been built, for the sea to lap at and gulls to settle round. */
  readonly town: Town;
};

/**
 * What's there before anyone has built anything: the light, the sky, the sea
 * and the gulls. It's memoised, so nothing that moves about the meadow ever
 * redraws it, and only a change to what's built does.
 */
export const MeadowScenery = memo(({ timeZone, town }: MeadowSceneryProps) => {
  return (
    <>
      <Daylight timeZone={timeZone} town={town} />
      <Gulls town={town} />
    </>
  );
});
