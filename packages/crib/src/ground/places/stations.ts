import type { FurnitureKind, YardPlace } from "@cribbit/models";

import { groundSize } from "../furniture/footprint";
import type { Vec2 } from "../geometry/vec2";
import type { Pose } from "../walking/pose";
import type { YardFitting } from "./workYard";

/**
 * A piece from the catalogue the work yard keeps for everyone, and what a
 * critter does there.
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

/** The pieces the yard keeps for everyone, whether or not the household builds its own. */
export type StationKind = Extract<YardPlace, FurnitureKind>;

/**
 * The stations along the far side of the work yard, past the last desks, and
 * the letterbox out behind the task board, where a critter goes to use a tool
 * its household has built no piece of its own for. Each faces the viewer, with
 * its user standing on the near side, so a tall bookshelf never hides the
 * critter at it and you see the books, the drawer and the lamp.
 */
export const stations: Readonly<Record<StationKind, Station>> = {
  bookshelf: station("bookshelf", "read", { x: 7, z: -2.3 }, Math.PI / 2, 0.65, { x: 0, z: 0.4 }),
  "filing-cabinet": station("filing-cabinet", "rummage", { x: 7, z: -0.9 }, Math.PI / 2, 0.65, {
    x: 0,
    z: 0.4,
  }),
  workbench: station("workbench", "hammer", { x: 7, z: 0.4 }, Math.PI / 2, 0.65, { x: 0, z: 0.4 }),
  letterbox: station("letterbox", "post", { x: -1.2, z: -3.25 }, 0, 0.65, { x: 0.45, z: 0 }),
};

/** Every station, in the order the yard lists them. */
export const stationKinds: readonly StationKind[] = [
  "bookshelf",
  "filing-cabinet",
  "workbench",
  "letterbox",
];

/** Whether the yard has a station of `kind`. */
export const isStation = (kind: string): kind is StationKind => {
  return (stationKinds as readonly string[]).includes(kind);
};

/**
 * What a critter does at a piece its agent uses a tool at: pins cards on a
 * kanban board, draws on a whiteboard, reads the calendar or looks the potted
 * plant over. At a piece the yard has too, such as a filing cabinet, it does
 * what it would there.
 */
const piecePoses: Partial<Readonly<Record<FurnitureKind, Pose>>> = {
  "kanban-board": "post",
  whiteboard: "post",
  calendar: "read",
  "potted-plant": "gaze",
};

/** What a critter does at a piece of `kind` its agent uses a tool at. */
export const poseAtPiece = (kind: FurnitureKind): Pose => {
  return piecePoses[kind] ?? (isStation(kind) ? stations[kind].pose : "read");
};

/** What a critter does at one of the yard's own fittings. */
export const poseInYard = (place: YardPlace): Pose => {
  return isStation(place) ? stations[place].pose : "post";
};
