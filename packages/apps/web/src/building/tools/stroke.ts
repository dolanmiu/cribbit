import {
  type Block,
  type HomePlan,
  isBuilt,
  isDry,
  isLand,
  isPaved,
  meadowGrid,
  plotAt,
  type PlotId,
  type Town,
} from "@punktown/crib/ground";

import { landStorey } from "../../town/land/raiseLand";
import { actOnHome, canPave, type HomeAction, isBuildable } from "../homeAction";
import { nextTo, pickTarget, type Target } from "../pick/pickTarget";
import { downTo, type Ray } from "../pick/prism";
import type { BuildCursor, BuildPointer, BuildState } from "./buildState";
import type { BuildTool } from "./buildTools";

type Stroke = Extract<BuildCursor, { kind: "stroke" }>;

/** How far a pointer can go between two looks at what's under it, so a quick drag skips nothing. */
const stride = 0.35;

const nothing = { type: "clear", land: [], blocks: [], paths: [], walls: [] } as const;

/** Whether taking something away would leave furniture with nothing under it: no ground, or no floor. */
export const wouldSink = (
  home: HomePlan,
  furnished: readonly Block[],
  action: HomeAction,
): boolean => {
  const { town } = actOnHome(home, action);
  const holds = (on: Town, { plot, storey }: Block) =>
    storey === 0 ? isDry(on, plot) : isBuilt(on, plot, storey);

  return furnished.some((floor) => holds(home.town, floor) && !holds(town, floor));
};

/** What a tool would do to what's pointed at, or `null` for nothing. */
export const actionOn = (
  { home, shape, paint, furnished }: BuildState,
  tool: BuildTool,
  target: Target,
): HomeAction | null => {
  if (tool === "build") {
    const block = nextTo(target);

    if (block === null) {
      return null;
    }

    if (block.storey === landStorey) {
      return isLand(home.town, block.plot) ? null : { type: "raise", plots: [block.plot] };
    }

    return isBuildable(home, block) ? { type: "build", blocks: [block], shape, paint } : null;
  }

  if (tool === "path") {
    return (target.kind === "sea" || target.kind === "ground") &&
      canPave(home, target.plot) &&
      !isPaved(home.town, target.plot)
      ? { type: "pave", plots: [target.plot] }
      : null;
  }

  if (tool === "paint") {
    return target.kind === "block" ? { type: "paint", blocks: [target.block], paint } : null;
  }

  const cleared: HomeAction | null =
    target.kind === "wall"
      ? { ...nothing, walls: [target.wall] }
      : target.kind === "block"
        ? { ...nothing, blocks: [target.block] }
        : target.kind === "sea"
          ? null
          : target.paved && (target.side === null || !isLand(home.town, target.plot))
            ? { ...nothing, paths: [target.plot] }
            : { ...nothing, land: [target.plot] };

  return cleared !== null && wouldSink(home, furnished, cleared) ? null : cleared;
};

/** Two parts of one stroke as one action. They're always of a kind, since a stroke never changes tool. */
const joined = (first: HomeAction, more: HomeAction): HomeAction => {
  const isIn = ({ plot, storey }: Block, blocks: readonly Block[]) =>
    blocks.some((block) => block.plot === plot && block.storey === storey);
  const blocks = (own: readonly Block[], added: readonly Block[]) => [
    ...own,
    ...added.filter((block) => !isIn(block, own)),
  ];
  const all = <Item>(own: readonly Item[], added: readonly Item[]) => [
    ...new Set([...own, ...added]),
  ];

  if (
    (first.type === "raise" && more.type === "raise") ||
    (first.type === "pave" && more.type === "pave")
  ) {
    return { ...first, plots: all(first.plots, more.plots) };
  }

  if (
    (first.type === "build" && more.type === "build") ||
    (first.type === "paint" && more.type === "paint")
  ) {
    return { ...first, blocks: blocks(first.blocks, more.blocks) };
  }

  return first.type === "clear" && more.type === "clear"
    ? {
        type: "clear",
        land: all(first.land, more.land),
        blocks: blocks(first.blocks, more.blocks),
        paths: all(first.paths, more.paths),
        walls: all(first.walls, more.walls),
      }
    : first;
};

/** Which storey an action is on, for the rest of its stroke to keep to. */
const storeyOf = (action: HomeAction): number => {
  return action.type === "build" || action.type === "paint" || action.type === "clear"
    ? (action.blocks[0]?.storey ?? landStorey)
    : landStorey;
};

/** Starts a stroke where the pointer went down, or `null` where the tool does nothing. */
export const beginStroke = (state: BuildState, pointer: BuildPointer): Stroke | null => {
  const { ray, erasing } = pointer;
  const tool = erasing ? "remove" : state.tool;
  const pick = pickTarget(state.home, ray);
  const action = pick === null ? null : actionOn(state, tool, pick.target);

  return pick === null || action === null
    ? null
    : {
        kind: "stroke",
        tool,
        action,
        storey: storeyOf(action),
        height: pick.height,
        at: downTo(ray, pick.height),
        over: pointer,
      };
};

/** What a stroke would do to a plot it's drawn over: the same as it began with, on the same storey. */
const sameOn = (state: BuildState, { action, storey }: Stroke, plot: PlotId): HomeAction | null => {
  const { home, furnished } = state;
  const { town } = home;

  switch (action.type) {
    case "raise":
      return isLand(town, plot) ? null : { type: "raise", plots: [plot] };
    case "pave":
      return canPave(home, plot) ? { type: "pave", plots: [plot] } : null;
    case "build":
      return isBuildable(home, { plot, storey }) ? { ...action, blocks: [{ plot, storey }] } : null;
    case "paint":
      return null;
    case "clear": {
      const more: HomeAction | null =
        action.blocks.length > 0
          ? isBuilt(town, plot, storey)
            ? { ...nothing, blocks: [{ plot, storey }] }
            : null
          : action.paths.length > 0
            ? isPaved(town, plot)
              ? { ...nothing, paths: [plot] }
              : null
            : action.land.length > 0 && isLand(town, plot)
              ? { ...nothing, land: [plot] }
              : null;

      return more !== null && wouldSink(home, furnished, joined(action, more)) ? null : more;
    }
  }
};

/** Carries a stroke on to where the pointer is now, over everything on the way. */
export const carryOn = (state: BuildState, stroke: Stroke, ray: Ray): Stroke => {
  // Paint and old walls go by what's under the pointer, since both are only ever on what's already there.
  if (stroke.action.type === "paint" || (stroke.tool === "remove" && isWallStroke(stroke))) {
    const pick = pickTarget(state.home, ray);
    const more = pick === null ? null : actionOn(state, stroke.tool, pick.target);
    const fits =
      more !== null && (more.type === "paint" || (more.type === "clear" && more.walls.length > 0));

    return fits ? { ...stroke, action: joined(stroke.action, more) } : stroke;
  }

  const to = downTo(ray, stroke.height);

  if (to === null) {
    return stroke;
  }

  const from = stroke.at ?? to;
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / stride));
  const action = Array.from({ length: steps }, (_, step) => (step + 1) / steps).reduce<HomeAction>(
    (soFar, along) => {
      const plot = plotAt(meadowGrid, {
        x: from.x + (to.x - from.x) * along,
        z: from.z + (to.z - from.z) * along,
      });
      const more = plot === null ? null : sameOn(state, { ...stroke, action: soFar }, plot.id);

      return more === null ? soFar : joined(soFar, more);
    },
    stroke.action,
  );

  return { ...stroke, action, at: to };
};

const isWallStroke = ({ action }: Stroke): boolean =>
  action.type === "clear" && action.walls.length > 0;
