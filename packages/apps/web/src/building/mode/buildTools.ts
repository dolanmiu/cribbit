import type { OpeningKind } from "../openings/openingKind";

/** The tools in the build palette. */
export type BuildTool = "wall" | "door" | "window" | "remove";

/**
 * What pressing and dragging does with a tool: `draw` traces a new wall, `fit`
 * sets a fitting into a wall and slides it along, and `remove` sweeps walls away.
 */
export type BuildGesture =
  | { readonly kind: "draw" }
  | { readonly kind: "fit"; readonly fitting: OpeningKind }
  | { readonly kind: "remove" };

type BuildToolSpec = {
  readonly label: string;
  readonly hint: string;
  readonly gesture: BuildGesture;
};

export const buildTools: Readonly<Record<BuildTool, BuildToolSpec>> = {
  wall: {
    label: "Wall",
    hint: "Drag to draw a wall, or hold Shift for a straight one",
    gesture: { kind: "draw" },
  },
  door: {
    label: "Door",
    hint: "Click a wall to fit a door, and drag to slide it",
    gesture: { kind: "fit", fitting: "door" },
  },
  window: {
    label: "Window",
    hint: "Click a wall to fit a window, and drag to slide it",
    gesture: { kind: "fit", fitting: "window" },
  },
  remove: {
    label: "Remove",
    hint: "Click a wall or fitting to remove it, or drag across walls",
    gesture: { kind: "remove" },
  },
};

/** Palette order, matching how a house goes up: walls first, then what fills them. */
export const buildToolOrder: readonly BuildTool[] = ["wall", "door", "window", "remove"];
