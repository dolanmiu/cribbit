import {
  type Block,
  type HomePlan,
  isBuilt,
  isLand,
  isWalled,
  meadowGrid,
  mostStoreys,
  type Path,
} from "@cribbit/crib/ground";

import { landStorey } from "../../town/land/raiseLand";
import { footOf, townSize } from "../../town/size";
import { actOnHome, type HomeAction } from "../homeAction";
import { nextTo, pickTarget, type Target } from "../pick/pickTarget";
import type { BuildState } from "./buildState";
import { type BuildTool, buildTools, shapeNames } from "./buildTools";
import { actionOn } from "./stroke";

/** Where a click would act, drawn as the outline of a block in the air. */
export type Ghost = {
  readonly outline: Path;
  readonly low: number;
  readonly high: number;
  readonly doing: "adding" | "painting" | "removing";
};

/** What the pointer is over and what clicking would do, or `null` with the pointer elsewhere or busy. */
const pointedAt = (state: BuildState) => {
  const { cursor, home } = state;

  if (cursor.kind !== "hover") {
    return null;
  }

  const tool: BuildTool = cursor.erasing ? "remove" : state.tool;
  const target = pickTarget(home, cursor.ray)?.target ?? null;

  return target === null ? null : { tool, target, action: actionOn(state, tool, target) };
};

/** The plan as it shows: as stored, with any stroke under way already made. */
export const shownHome = ({ home, cursor }: BuildState): HomePlan => {
  return cursor.kind === "stroke" ? actOnHome(home, cursor.action) : home;
};

/** The one thing an action from a hover is about. */
const blockOfAction = (action: HomeAction): Block | null => {
  const at = (plot: number | undefined): Block | null =>
    plot === undefined ? null : { plot, storey: landStorey };

  switch (action.type) {
    case "raise":
    case "pave":
      return at(action.plots[0]);
    case "build":
    case "paint":
      return action.blocks[0] ?? null;
    case "clear":
      return action.blocks[0] ?? at(action.paths[0] ?? action.land[0]);
  }
};

/** Outlines what a click would add, repaint or take away. */
export const ghostOf = (state: BuildState): Ghost | null => {
  const action = pointedAt(state)?.action ?? null;
  const block = action === null ? null : blockOfAction(action);

  if (action === null || block === null) {
    return null;
  }

  const { plot, storey } = block;
  const isSurface = action.type === "pave" || (action.type === "clear" && action.paths.length > 0);
  const [low, high] =
    storey !== landStorey
      ? [footOf(storey), footOf(storey + 1)]
      : [isSurface ? 0.02 : townSize.sea, 0.04];

  return {
    outline: meadowGrid.plots[plot].corners.map((corner) => meadowGrid.points[corner]),
    low,
    high,
    doing: action.type === "clear" ? "removing" : action.type === "paint" ? "painting" : "adding",
  };
};

/** Why building on something would do nothing. */
const whyNot = ({ town, drawn }: HomePlan, target: Target): string | null => {
  const block = nextTo(target);

  if (target.kind === "wall") {
    return "That's an old wall. Remove it to build here";
  }

  if (block === null) {
    return "The meadow stops here";
  }

  if (block.storey >= mostStoreys) {
    return `Nothing goes higher than ${mostStoreys} storeys`;
  }

  return block.storey >= 0 &&
    !isBuilt(town, block.plot, block.storey) &&
    isWalled(drawn, block.plot)
    ? "An old wall is in the way. Remove it to build here"
    : null;
};

/** What building on something would do. */
const howTo = ({ shape }: BuildState, target: Target): string => {
  const { noun } = shapeNames[shape];

  switch (target.kind) {
    case "sea":
      return "Click to raise land, or drag to raise more";
    case "ground":
      return target.side === null
        ? `Click to build ${noun}, or drag to build a row`
        : "Click to push the shore out";
    default:
      return "side" in target && target.side !== null
        ? "Click to build out from this wall"
        : "Click to build up";
  }
};

/** The status line while building: what a click would do where the pointer is, or why it would do nothing. */
export const describeBuild = (state: BuildState): string => {
  const { hint } = buildTools[state.tool];
  const pointed = pointedAt(state);

  if (pointed === null) {
    return hint;
  }

  const { tool, target, action } = pointed;

  if (tool === "build") {
    return whyNot(state.home, target) ?? howTo(state, target);
  }

  if (tool === "remove" && action === null && target.kind !== "sea") {
    return "Furniture stands on that. Move it before taking the ground away";
  }

  if (action?.type === "clear") {
    return action.land.length > 0
      ? "Click to give this back to the sea"
      : "Click to take this away, or drag to take more";
  }

  if (tool === "path" && target.kind === "sea") {
    return "Drag to lay a pier or a bridge";
  }

  return tool === "path" && action === null && target.kind === "block"
    ? isLand(state.home.town, target.block.plot)
      ? "Paths go round buildings, or under an arch"
      : "Piers go round buildings, or under an arch"
    : buildTools[tool].hint;
};
