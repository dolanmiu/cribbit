import { chatBench, flowerBed, needSpots } from "../../critters/places/needSpots";
import { stations } from "../../critters/places/stations";
import {
  deskReach,
  deskSize,
  deskSpot,
  outTray,
  standAt,
  taskBoard,
} from "../../critters/places/workYard";
import { gardenBed } from "../../garden/garden";
import { hills, meadowGround, pond, treePositions } from "../../MeadowScenery/sceneryLayout";
import type { Vec2 } from "../geometry/vec2";
import type { Fixture } from "./fixtures";
import type { Area, Lot } from "./lot";

/** How much ground a critter takes, about its middle, standing or sitting. */
const critterRoom = 0.35;

/** The ground `width` by `depth` about `at`. */
const around = (at: Vec2, width: number, depth: number): Area => {
  return {
    minX: at.x - width / 2,
    maxX: at.x + width / 2,
    minZ: at.z - depth / 2,
    maxZ: at.z + depth / 2,
  };
};

/** The smallest box holding all of `areas`, with `margin` to spare. */
const boxAround = (areas: readonly Area[], margin = 0.15): Fixture["shape"] => {
  return {
    kind: "box",
    minX: Math.min(...areas.map(({ minX }) => minX)) - margin,
    maxX: Math.max(...areas.map(({ maxX }) => maxX)) + margin,
    minZ: Math.min(...areas.map(({ minZ }) => minZ)) - margin,
    maxZ: Math.max(...areas.map(({ maxZ }) => maxZ)) + margin,
  };
};

/** Where a critter stands or sits at `at`. */
const critterAt = (at: Vec2): Area => around(at, critterRoom * 2, critterRoom * 2);

/** Enough desks for a household of thirty, doubling up once the rows fill. */
const desks = Array.from({ length: 30 }, (_, slot) => {
  const spot = deskSpot(slot);

  return [
    critterAt(spot),
    around({ x: spot.x, z: spot.z + deskReach }, deskSize.width, deskSize.depth),
  ];
}).flat();

/** Every fitting in the yard, and the three places side by side to stand at each. */
const fittings = [taskBoard, outTray, ...Object.values(stations)].flatMap((fitting) => [
  around(fitting.at, fitting.size.width, fitting.size.depth),
  ...[0, 1, 2].map((slot) => critterAt(standAt(fitting, slot))),
]);

/** The seats critters take seeing to `need`, and what stands there. */
const breakSpot = (need: keyof typeof needSpots, also: readonly Area[] = []): Area[] => {
  const { seats, blocks } = needSpots[need];

  return [
    ...seats.map(({ at }) => critterAt(at)),
    ...(blocks === null ? [] : [around(blocks.at, blocks.width, blocks.depth)]),
    ...also,
  ];
};

/**
 * Where a hill meets the ground: it is a sphere squashed into a dome and sunk
 * partway, so it covers less than its full width.
 */
const hillFixtures: Fixture[] = hills.map(({ position: [x, y, z], scale: [wide, tall, deep] }) => {
  const atGround = Math.sqrt(Math.max(0, 1 - (y / tall) ** 2));

  return {
    name: "a hill",
    shape: { kind: "oval", at: { x, z }, radiusX: wide * atGround, radiusZ: deep * atGround },
  };
});

/**
 * A tree, taking the ground under its boughs, `reach` across for each unit
 * it's scaled: its lowest boughs for building, or its trunk for walking past.
 */
const treeFixtures = (reach: number): Fixture[] =>
  treePositions.map(({ x, z, scale }) => ({
    name: "a tree",
    shape: { kind: "oval", at: { x, z }, radiusX: reach * scale, radiusZ: reach * scale },
  }));

const pondFixture: Fixture = {
  name: "the pond",
  shape: { kind: "oval", at: pond.at, radiusX: pond.radiusX, radiusZ: pond.radiusZ },
};

const gardenBedFixture: Fixture = { name: "the garden bed", shape: boxAround([gardenBed], 0.2) };

/** The meadow's own scenery, which nothing is built through: the pond, the hills, the trees and the garden bed. */
const sceneryFixtures: readonly Fixture[] = [
  pondFixture,
  ...hillFixtures,
  ...treeFixtures(0.7),
  gardenBedFixture,
];

/**
 * The scenery critters walk round: the pond, the hills, the trunks of the
 * trees, under whose boughs they fit, and the garden bed.
 */
export const walkedRound: readonly Fixture[] = [
  pondFixture,
  ...hillFixtures,
  ...treeFixtures(0.25),
  gardenBedFixture,
];

/**
 * Where the household's critters work and take their breaks, which they
 * already find their own way round: the work yard with its desks, task board,
 * out-tray and stations, and each break spot with its seats.
 */
const placeFixtures: readonly Fixture[] = [
  { name: "the work yard", shape: boxAround([...desks, ...fittings]) },
  { name: "the picnic table", shape: boxAround(breakSpot("hunger")) },
  {
    name: "the bench",
    shape: boxAround(breakSpot("social", [around(chatBench.at, 0.5, chatBench.length)])),
  },
  {
    name: "the flower bed",
    shape: boxAround(breakSpot("fun", [critterAt(flowerBed)])),
  },
  { name: "the cosy corner", shape: boxAround([...breakSpot("energy"), ...breakSpot("comfort")]) },
  { name: "the pond", shape: boxAround(breakSpot("hygiene")) },
];

/** Everything the meadow keeps for itself, in the order the tray names them. */
export const meadowFixtures: readonly Fixture[] = [...placeFixtures, ...sceneryFixtures];

/**
 * The whole meadow, which is all the household's to build on, but for its
 * fixtures: the work yard, the break spots, the pond, the hills and the trees.
 */
export const meadowLot: Lot = {
  minX: -meadowGround.width / 2,
  maxX: meadowGround.width / 2,
  minZ: -meadowGround.depth / 2,
  maxZ: meadowGround.depth / 2,
  fixtures: meadowFixtures,
};
