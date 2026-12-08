import type { AgentActivity } from "@cribbit/models";

import type { Pose } from "../walking/poses";
import type { YardFitting } from "./workYard";

/** Somewhere in the work yard an agent's step sends its critter, and what it does there. */
export type Station = YardFitting & { readonly pose: Pose };

/** The steps that send a critter from its desk: writing and thinking keep it there. */
export type StationKind = Exclude<AgentActivity, "writing" | "thinking">;

/**
 * The stations along the far side of the work yard, past the last desks, and
 * the mailbox out behind the task board. Each faces the viewer, with its user
 * standing on the near side, so a tall bookshelf never hides the critter
 * reading at it and you see the books, the drawer and the lamp. While its agent works, a critter goes where
 * the agent's latest step says: the bookshelf to read, the filing cabinet to
 * search, the workbench to run a command, the mailbox to fetch from the web.
 * Writing keeps it at its desk, and thinking has it pondering there.
 */
export const stations: Readonly<Record<StationKind, Station>> = {
  reading: {
    at: { x: 7, z: -2.3 },
    facing: Math.PI / 2,
    size: { width: 0.35, depth: 0.95 },
    stand: { x: 7.65, z: -2.3 },
    standFacing: -Math.PI / 2,
    spread: { x: 0, z: 0.4 },
    pose: "read",
  },
  searching: {
    at: { x: 7, z: -0.9 },
    facing: Math.PI / 2,
    size: { width: 0.4, depth: 0.5 },
    stand: { x: 7.65, z: -0.9 },
    standFacing: -Math.PI / 2,
    spread: { x: 0, z: 0.4 },
    pose: "rummage",
  },
  running: {
    at: { x: 7, z: 0.4 },
    facing: Math.PI / 2,
    size: { width: 0.5, depth: 0.9 },
    stand: { x: 7.65, z: 0.4 },
    standFacing: -Math.PI / 2,
    spread: { x: 0, z: 0.4 },
    pose: "hammer",
  },
  fetching: {
    at: { x: -1.2, z: -3.25 },
    facing: 0,
    size: { width: 0.25, depth: 0.25 },
    stand: { x: -1.2, z: -2.6 },
    standFacing: Math.PI,
    spread: { x: 0.45, z: 0 },
    pose: "post",
  },
};

/** Which station `activity` sends a working critter to, or `null` for its own desk. */
export function stationKindOf(activity: AgentActivity | null): StationKind | null {
  return activity === null || activity === "writing" || activity === "thinking" ? null : activity;
}

/** The station `activity` sends a working critter to, or `null` for its own desk. */
export function stationFor(activity: AgentActivity | null): Station | null {
  const kind = stationKindOf(activity);

  return kind === null ? null : stations[kind];
}
