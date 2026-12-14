import type { AgentActivity, FurnitureKind } from "@cribbit/models";

import type { Vec2 } from "../../building/geometry/vec2";
import { groundSize } from "../../furniture/footprint";
import type { Pose } from "../walking/poses";
import type { YardFitting } from "./workYard";

/**
 * Somewhere in the work yard an agent's step sends its critter: a piece from
 * the catalogue, and what the critter does there.
 */
export type Station = YardFitting & { readonly kind: FurnitureKind; readonly pose: Pose };

/**
 * A catalogue piece standing at `at`, facing `facing`, with its user standing
 * `reach` in front of it and turned to face it, critters side by side along
 * `spread`. Its ground comes from the catalogue, turned as it stands.
 */
const station = (
  kind: FurnitureKind,
  pose: Pose,
  at: Vec2,
  facing: number,
  reach: number,
  spread: Vec2,
): Station => {
  return {
    kind,
    pose,
    at,
    facing,
    size: groundSize(kind, facing),
    stand: { x: at.x + Math.sin(facing) * reach, z: at.z + Math.cos(facing) * reach },
    standFacing: facing + Math.PI,
    spread,
  };
};

/** The steps that send a critter from its desk: writing and thinking keep it there. */
export type StationKind = Exclude<AgentActivity, "writing" | "thinking">;

/**
 * The stations along the far side of the work yard, past the last desks, and
 * the letterbox out behind the task board. While its agent works, a critter
 * goes where the agent's latest step says: the bookshelf to read, the filing
 * cabinet to search, the workbench to run a command, the letterbox to fetch
 * from the web. Writing keeps it at its desk, and thinking has it pondering
 * there. Each faces the viewer, with its user standing on the near side, so a
 * tall bookshelf never hides the critter reading at it and you see the books,
 * the drawer and the lamp.
 */
export const stations: Readonly<Record<StationKind, Station>> = {
  reading: station("bookshelf", "read", { x: 7, z: -2.3 }, Math.PI / 2, 0.65, { x: 0, z: 0.4 }),
  searching: station("filing-cabinet", "rummage", { x: 7, z: -0.9 }, Math.PI / 2, 0.65, {
    x: 0,
    z: 0.4,
  }),
  running: station("workbench", "hammer", { x: 7, z: 0.4 }, Math.PI / 2, 0.65, { x: 0, z: 0.4 }),
  fetching: station("letterbox", "post", { x: -1.2, z: -3.25 }, 0, 0.65, { x: 0.45, z: 0 }),
};

/** Every station, in the order the yard lists them. */
export const stationKinds: readonly StationKind[] = ["reading", "searching", "running", "fetching"];

/**
 * What a critter does at a piece its agent works at through the crib's
 * tools: pins cards on a kanban board, draws on a whiteboard, reads the
 * calendar or looks the potted plant over. At a station's piece, such as a
 * filing cabinet, it does what it would at the station.
 */
const piecePoses: Partial<Readonly<Record<FurnitureKind, Pose>>> = {
  "kanban-board": "post",
  whiteboard: "post",
  calendar: "read",
  "potted-plant": "gaze",
};

/** What a critter does at a piece of `kind` its agent is working at. */
export const poseAtPiece = (kind: FurnitureKind): Pose => {
  return (
    piecePoses[kind] ??
    stationKinds.map((station) => stations[station]).find((station) => station.kind === kind)
      ?.pose ??
    "read"
  );
};

/** Which station `activity` sends a working critter to, or `null` for its own desk. */
export const stationKindOf = (activity: AgentActivity | null): StationKind | null => {
  return activity === null || activity === "writing" || activity === "thinking" ? null : activity;
};

/** The station `activity` sends a working critter to, or `null` for its own desk. */
export const stationFor = (activity: AgentActivity | null): Station | null => {
  const kind = stationKindOf(activity);

  return kind === null ? null : stations[kind];
};
