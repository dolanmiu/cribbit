import type { FurnitureKind, YardPlace } from "@punktown/models";

import { furnitureSpecs } from "../../furniture/catalogue";
import type { PlacedFurniture } from "../furniture/footprint";
import { distance } from "../geometry/vec2";
import { householdScale } from "../scale";
import { stairsOf } from "../stairs/stairs";
import type { HomePlan } from "../town/homePlan";
import { apart, onStorey, type Spot, storeyOf } from "../town/storeys";
import { furnishedHome } from "./furnishedHome";
import { isStation } from "./stations";
import { standAt, type YardFitting } from "./workYard";
import type { DeskPlace, Yard } from "./yard";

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
  readonly spot: Spot;
  readonly facing: number;
};

/** How near two critters can stand at a piece before one is in the other's way. */
const elbowRoom = 0.3 * householdScale;

/** How far along a critter stands when every seat at a piece is taken. */
const besideBy = 0.4 * householdScale;

/**
 * How much further off everything on another floor counts as, storey by
 * storey, since the way there is by the stairs however near overhead it is.
 */
const byStairs = 4;

/** Near enough how far the walk is from one spot to another, for telling which of several is nearest. */
const walkTo = (from: Spot, to: Spot): number => {
  return distance(from, to) + Math.abs(storeyOf(from) - storeyOf(to)) * byStairs;
};

/** What of the crib finding a tool's place goes by: what's built, its furniture, and where its yard is laid out. */
export type ToolGround = {
  readonly home: HomePlan;
  readonly furniture: readonly PlacedFurniture[];
  readonly yard: Yard;
  /** The desk of the critter whose tool it is, where it uses anything there's no room out for. */
  readonly desk: DeskPlace;
};

const yardFitting = (yard: Yard, place: YardPlace): YardFitting | null => {
  if (isStation(place)) {
    return yard.stations[place] ?? null;
  }

  return place === "task-board" ? yard.taskBoard : yard.outTray;
};

const inYard = (
  place: YardPlace,
  { yard, desk }: ToolGround,
  isFree: (spot: Spot) => boolean,
): ToolPlace => {
  const fitting = yardFitting(yard, place);

  if (fitting === null) {
    return { furnitureId: null, yard: place, visiting: null, spot: desk.spot, facing: 0 };
  }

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
const visitorBeside = 0.55 * householdScale;

/**
 * Where a critter stands to ask `critterId`, who works at `desk`, something:
 * beside it, turned towards it, on whichever side is free.
 */
export const visitorPlace = (
  critterId: string,
  { spot: desk }: DeskPlace,
  taken: readonly Spot[] = [],
): ToolPlace => {
  const sides = [visitorBeside, -visitorBeside];
  const isFree = (side: number): boolean =>
    taken.every((other) => apart(other, { x: desk.x + side, z: desk.z }) > elbowRoom);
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
 * more stand beside, since two agents may read one board at once. Anything of
 * the yard's that isn't out yet, for want of land, is used from its own desk.
 */
export const toolPlaceAt = (
  to: Destination,
  from: Spot,
  ground: ToolGround,
  taken: readonly Spot[] = [],
): ToolPlace | string => {
  const { furniture, home } = ground;
  const isFree = (spot: Spot): boolean => taken.every((other) => apart(other, spot) > elbowRoom);

  if ("yard" in to) {
    return inYard(to.yard, ground, isFree);
  }

  const isWanted = (piece: { readonly id: string; readonly kind: FurnitureKind }): boolean =>
    "kind" in to ? piece.kind === to.kind : piece.id === to.furnitureId;
  const standing = furniture.filter(isWanted);
  const [nearest] = furnishedHome(furniture, home)
    .seats.filter(({ furnitureId }) => standing.some(({ id }) => id === furnitureId))
    .sort(
      (a, b) =>
        Number(isFree(b.at)) - Number(isFree(a.at)) || walkTo(from, a.at) - walkTo(from, b.at),
    );

  if (nearest !== undefined) {
    const { furnitureId, at, facing } = nearest;
    const beside = isFree(at)
      ? at
      : onStorey(
          { x: at.x + Math.cos(facing) * besideBy, z: at.z - Math.sin(facing) * besideBy },
          storeyOf(at),
        );

    return { furnitureId, yard: null, visiting: null, spot: beside, facing };
  }

  if ("kind" in to && isStation(to.kind)) {
    return inYard(to.kind, ground, isFree);
  }

  const kind = "kind" in to ? to.kind : standing[0]?.kind;
  const name = kind === undefined ? "piece" : furnitureSpecs[kind].name.toLowerCase();

  if (standing.length === 0) {
    return `No ${name} stands in the town: the household buys one in the meadow, in Buy mode.`;
  }

  return standing.some(({ at, storey = 0 }) =>
    stairsOf(home, furniture).reach(onStorey(at, storey)),
  )
    ? `Nobody can get to the ${name}: the household has to leave room to stand in front of it.`
    : `Nobody can get to the ${name}: there's no room for stairs up to the floor it's on.`;
};
