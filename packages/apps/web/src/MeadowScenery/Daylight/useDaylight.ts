import { useEffect, useState } from "react";

import { type Daylight, daylightIn } from "./lightOfDay";

/** Light changes slowly enough that looking again each minute never shows a step. */
const lookAgainEveryMs = 60_000;

/** The meadow's light as the day goes by in `timeZone`, or by this computer's own clock with `null`. */
export const useDaylight = (timeZone: string | null): Daylight => {
  const [nowMs, setNowMs] = useState(Date.now);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), lookAgainEveryMs);

    return () => window.clearInterval(timer);
  }, []);

  return daylightIn(timeZone, nowMs);
};
