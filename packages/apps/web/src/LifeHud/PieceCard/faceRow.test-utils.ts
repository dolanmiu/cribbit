import type { HookRow } from "./pieceHooks";

/** A hook's row as a face is given it: unwired, unless `value` says what it holds. */
export const faceRow = (label: string, value: string | null = null): HookRow => ({
  key: "hook",
  label,
  hint: "Wire it up to something",
  shows: value,
  value,
  wiring: value === null ? null : "Wired by hand",
  kept: null,
  inHand: null,
  wireUp: `Wire up ${label}`,
});
