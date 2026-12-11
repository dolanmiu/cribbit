import { useEffect, useState } from "react";

/**
 * The time, read again every `everyMs`. Whether a question can still be
 * answered rests on its runner having beaten lately, which changes with
 * nothing written to the crib, so the popup looks at the clock as well.
 */
export const useNow = (everyMs: number): number => {
  const [nowMs, setNowMs] = useState(Date.now);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), everyMs);

    return () => clearInterval(timer);
  }, [everyMs]);

  return nowMs;
};
