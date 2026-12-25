import { type GroundPoint, groundPointSpec, storeySpec } from "./ground";
import { limits } from "./limits";
import type { ShapeSpec } from "./schema";

/**
 * The work yard's own fittings a tool can be used at. The yard always has
 * them, so some tools work in a crib that hasn't bought a thing.
 */
export const yardPlaces = [
  "bookshelf",
  "filing-cabinet",
  "workbench",
  "letterbox",
  "task-board",
  "out-tray",
] as const;

export type YardPlace = (typeof yardPlaces)[number];

/**
 * A critter off to use one of its agent's tools. Its runner holds the tool
 * back until the critter has had time to walk there, so what the meadow shows
 * is the tool being used, never a picture of one used already.
 *
 * The runner works the walk out and says where the critter ends up and how
 * long it has to get there. Everyone's meadow walks it from wherever it
 * stands, to arrive as the tool starts.
 */
export type AgentErrand = {
  /** The tool, in words, such as "Google Calendar: List events". Never what it was given. */
  readonly tool: string;
  /** The yard's own fitting it's used at, or `null` for a piece of furniture (`workingAt`). */
  readonly yard: YardPlace | null;
  readonly spot: GroundPoint;
  /** The storey that's on, counting up from the ground's, 0, which is what's meant with none said. */
  readonly storey?: number;
  /** Which way it faces there, as a turn about the vertical from facing +z. */
  readonly facing: number;
  /** How long it has to get there, from when this was written; 0 when it's there already. */
  readonly seconds: number;
  /** Whether it has finished there and gone back to its desk, with only `problem` left to say. */
  readonly over: boolean;
  /** Why the tool didn't work, which the critter says over its head; `null` when nothing's wrong. */
  readonly problem: string | null;
};

/** The longest walk a runner may say: well past any across the meadow, round every wall. */
const longestWalkSeconds = 600;

export const agentErrandSpec: ShapeSpec<AgentErrand> = {
  kind: "shape",
  fields: {
    tool: { kind: "string", maxLength: limits.tool },
    yard: { kind: "oneOf", values: yardPlaces, nullable: true },
    spot: groundPointSpec,
    storey: storeySpec,
    facing: { kind: "number", min: -4 * Math.PI, max: 4 * Math.PI },
    seconds: { kind: "number", min: 0, max: longestWalkSeconds },
    over: { kind: "bool" },
    problem: { kind: "string", maxLength: limits.problem, nullable: true },
  },
};
