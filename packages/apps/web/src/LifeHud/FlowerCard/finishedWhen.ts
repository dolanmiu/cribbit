const dayMs = 24 * 60 * 60_000;

/** Midnight before `ms`, in the player's own time zone, so "yesterday" means theirs. */
const dayOf = (ms: number): number => {
  const date = new Date(ms);

  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
};

/** When work finished, said as a person would: "today", "yesterday" or "3 days ago". */
export const finishedWhen = (finishedAtMs: number, nowMs: number): string => {
  const days = Math.max(0, Math.round((dayOf(nowMs) - dayOf(finishedAtMs)) / dayMs));

  return days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
};
