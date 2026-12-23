import type { FurnitureKind, YardPlace } from "@cribbit/models";

import { furnitureSpecs } from "../../furniture/catalogue";
import type { PlacedFurniture } from "../furniture/footprint";
import { distance, type Vec2 } from "../geometry/vec2";
import type { BuildPlan } from "../plan/buildPlan";
import { furnishedHome } from "./furnishedHome";
import { isStation, stations } from "./stations";
import { deskSpot, outTray, standAt, taskBoard, type YardFitting } from "./workYard";

/**
 * Where a tool is used: at one piece of furniture, such as the kanban board it
 * reads; at whichever piece of a kind stands nearest, such as a calendar for a
 * calendar plugin; or at one of the yard's own fittings.
 */
export type Destination =
  | { readonly furnitureId: string }
  | { readonly kind: FurnitureKind }
  | { readonly yard: YardPlace };

/** Another critter's desk, where one goes to ask it something. */
export type Neighbour = { readonly critterId: string };

/** Where a critter stands to use a tool, and what it stands at. */
export type ToolPlace = {
  /** The piece, or `null` for one of the yard's own fittings. */
  readonly furnitureId: string | null;
  /** The yard's fitting, or `null` for a piece. */
  readonly yard: YardPlace | null;
  /** The critter whose desk it's at, asking it something, or `null` anywhere else. */
  readonly visiting: string | null;
  readonly spot: Vec2;
  readonly facing: number;
};

/** How near two critters can stand at a piece before one is in the other's way. */
const elbowRoom = 0.3;

/** How far along a critter stands when every seat at a piece is taken. */
const besideBy = 0.4;

const yardFitting = (place: YardPlace): YardFitting => {
  if (isStation(place)) {
    return stations[place];
  }

  return place === "task-board" ? taskBoard : outTray;
};

const inYard = (place: YardPlace, isFree: (spot: Vec2) => boolean): ToolPlace => {
  const fitting = yardFitting(place);
  const spots = [1, 0, 2].map((slot) => standAt(fitting, slot));

  return {
    furnitureId: null,
    yard: place,
    visiting: null,
    spot: spots.find(isFree) ?? spots[0],
    facing: fitting.standFacing,
  };
};

/** How far to either side of a critter at its desk a visitor stands, clear of the desk itself. */
const visitorBeside = 0.55;

/**
 * Where a critter stands to ask `critterId`, whose desk is the `slot`th,
 * something: beside it, turned towards it, on whichever side is free.
 */
export const visitorPlace = (
  critterId: string,
  slot: number,
  taken: readonly Vec2[] = [],
): ToolPlace => {
  const desk = deskSpot(slot);
  const sides = [visitorBeside, -visitorBeside];
  const isFree = (side: number): boolean =>
    taken.every((other) => distance(other, { x: desk.x + side, z: desk.z }) > elbowRoom);
  const side = sides.find(isFree) ?? visitorBeside;

  return {
    furnitureId: null,
    yard: null,
    visiting: critterId,
    spot: { x: desk.x + side, z: desk.z },
    facing: (-Math.sign(side) * Math.PI) / 2,
  };
};

/**
 * Where a critter standing at `from` goes to use a tool at `to`, with other
 * critters already at `taken`, or why it can't, in a sentence its agent and
 * the household can act on. A piece of the household's own comes before the
 * yard's, and the nearest of several before the rest, so where they put things
 * decides how far their critters walk. A piece with every seat taken has one
 * more stand beside, since two agents may read one board at once.
 */
export const toolPlaceAt = (
  to: Destination,
  from: Vec2,
  furniture: readonly PlacedFurniture[],
  plan: BuildPlan,
  taken: readonly Vec2[] = [],
): ToolPlace | string => {
  const isFree = (spot: Vec2): boolean => taken.every((other) => distance(other, spot) > elbowRoom);

  if ("yard" in to) {
    return inYard(to.yard, isFree);
  }

  const isWanted = (piece: { readonly id: string; readonly kind: FurnitureKind }): boolean =>
    "kind" in to ? piece.kind === to.kind : piece.id === to.furnitureId;
  const standing = furniture.filter(isWanted);
  const [nearest] = furnishedHome(furniture, plan)
    .seats.filter(({ furnitureId }) => standing.some(({ id }) => id === furnitureId))
    .sort(
      (a, b) =>
        Number(isFree(b.at)) - Number(isFree(a.at)) || distance(a.at, from) - distance(b.at, from),
    );

  if (nearest !== undefined) {
    const { furnitureId, at, facing } = nearest;
    const beside = isFree(at)
      ? at
      : { x: at.x + Math.cos(facing) * besideBy, z: at.z - Math.sin(facing) * besideBy };

    return { furnitureId, yard: null, visiting: null, spot: beside, facing };
  }

  if ("kind" in to && isStation(to.kind)) {
    return inYard(to.kind, isFree);
  }

  const kind = "kind" in to ? to.kind : standing[0]?.kind;
  const name = kind === undefined ? "piece" : furnitureSpecs[kind].name.toLowerCase();

  return standing.length === 0
    ? `No ${name} stands in the crib: the household buys one in the meadow, in Buy mode.`
    : `Nobody can get to the ${name}: the household has to leave room to stand in front of it.`;
};
