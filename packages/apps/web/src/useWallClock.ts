import { useEffect, useState } from "react";

/**
 * The real time, in milliseconds, read again every `everyMs`, or once only
 * when `everyMs` is `null`. Resting critters wander by the real clock rather
 * than the meadow's, so they move about even while the clock is paused, and
 * every player sees them in the same place.
 */
export const useWallClock = (everyMs: number | null): number => {
  const [nowMs, setNowMs] = useState(Date.now);

  useEffect(() => {
    if (everyMs === null) {
      return;
    }

    const timer = setInterval(() => setNowMs(Date.now()), everyMs);

    return () => clearInterval(timer);
  }, [everyMs]);

  return nowMs;
};
