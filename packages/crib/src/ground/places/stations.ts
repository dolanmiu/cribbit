import type { FurnitureKind, YardPlace } from "@punktown/models";

import { groundSize } from "../furniture/footprint";
import type { Vec2 } from "../geometry/vec2";
import { householdScale, toScale } from "../scale";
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

/** How far each side of the middle of its plot a station and whoever's using it stand. */
const eitherSide = 0.32 * householdScale;

const poses: Readonly<Record<StationKind, Pose>> = {
  bookshelf: "read",
  "filing-cabinet": "rummage",
  workbench: "hammer",
  letterbox: "post",
};

/**
 * One of the stations a critter goes to, to use a tool its household has built
 * no piece of its own for, on the plot about `middle`. Each faces the viewer,
 * with its user standing on the near side, so a tall bookshelf never hides the
 * critter at it and you see the books, the drawer and the lamp.
 */
export const stationAt = (kind: StationKind, { x, z }: Vec2): Station => {
  return kind === "letterbox"
    ? station(
        kind,
        poses[kind],
        { x, z: z - eitherSide },
        0,
        eitherSide * 2,
        toScale({ x: 0.4, z: 0 }),
      )
    : station(
        kind,
        poses[kind],
        { x: x - eitherSide, z },
        Math.PI / 2,
        eitherSide * 2,
        toScale({ x: 0, z: 0.36 }),
      );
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
  return piecePoses[kind] ?? (isStation(kind) ? poses[kind] : "read");
};

/** What a critter does at one of the yard's own fittings. */
export const poseInYard = (place: YardPlace): Pose => {
  return isStation(place) ? poses[place] : "post";
};
