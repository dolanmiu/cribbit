import type { Block, HomePlan } from "@punktown/crib/ground";
import type { Paint, Shape } from "@punktown/models";

import type { HomeAction } from "../homeAction";
import type { Ray, Vec3 } from "../pick/prism";
import type { BuildTool } from "./buildTools";

/** What the scene reports while building: a line of sight, and whether it's to take away whatever the tool. */
export type BuildPointer = { readonly ray: Ray; readonly erasing: boolean };

/** What the pointer is doing in Build. Only one of these can be true at once. */
export type BuildCursor =
  | { readonly kind: "idle" }
  | ({ readonly kind: "hover" } & BuildPointer)
  /**
   * The button is down: `action` is everything the stroke has done so far, which
   * already shows. It keeps to the storey it began on, by following the pointer
   * over a level at `height`.
   */
  | {
      readonly kind: "stroke";
      readonly tool: BuildTool;
      readonly action: HomeAction;
      readonly storey: number;
      readonly height: number;
      /** Where on that level the pointer was last. */
      readonly at: Vec3 | null;
      /** Where the pointer is now, for it to hover there once the button comes up; `null` off the meadow. */
      readonly over: BuildPointer | null;
    };

/** A stroke made, numbered so each is sent to the stored plan exactly once. */
export type BuildEdit = { readonly serial: number; readonly action: HomeAction };

export type BuildState = {
  readonly tool: BuildTool;
  readonly shape: Shape;
  readonly paint: Paint;
  readonly cursor: BuildCursor;
  readonly home: HomePlan;
  /** The ground and the floors with furniture on, which can't be left with nothing under them. */
  readonly furnished: readonly Block[];
  readonly edit: BuildEdit | null;
};

export type BuildPointerEvent =
  | { readonly type: "pointerMove"; readonly pointer: BuildPointer }
  | { readonly type: "pointerDown"; readonly pointer: BuildPointer }
  | { readonly type: "pointerUp" }
  | { readonly type: "pointerLeave" };

/**
 * Everything that can happen in Build, phrased as what the player did rather
 * than what should change, so the scene stays a thin source of events.
 */
export type BuildEvent =
  | BuildPointerEvent
  | { readonly type: "chooseTool"; readonly tool: BuildTool }
  | { readonly type: "chooseShape"; readonly shape: Shape }
  | { readonly type: "choosePaint"; readonly paint: Paint }
  | { readonly type: "cancel" }
  /** The stored plan changed, by this player's hand or another's. */
  | { readonly type: "homeChanged"; readonly home: HomePlan }
  | { readonly type: "furnishedChanged"; readonly furnished: readonly Block[] };

export const idle: BuildCursor = { kind: "idle" };

export const createBuildState = (home: HomePlan, furnished: readonly Block[]): BuildState => ({
  tool: "build",
  shape: "house",
  paint: "cream",
  cursor: idle,
  home,
  furnished,
  edit: null,
});
