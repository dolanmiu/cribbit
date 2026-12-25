import type { KeyboardEvent } from "react";

/** What a key does to the piece in hand in Buy mode. */
export const buyKeys: Readonly<Record<string, "turn" | "putAway">> = {
  r: "turn",
  R: "turn",
  Delete: "putAway",
  Backspace: "putAway",
};

/** How many floors a key goes up in Buy mode. */
export const floorKeys: Readonly<Record<string, number>> = { PageUp: 1, PageDown: -1 };

/**
 * What a key does to the plan while building, with Control or Command held:
 * Z undoes, Shift and Z redoes, and Y redoes too, as it does on Windows.
 */
export const buildKey = (event: KeyboardEvent<HTMLElement>): "undo" | "redo" | null => {
  const key = event.key.toLowerCase();

  if (!(event.ctrlKey || event.metaKey) || event.altKey) {
    return null;
  }

  return key === "y" || (key === "z" && event.shiftKey) ? "redo" : key === "z" ? "undo" : null;
};
