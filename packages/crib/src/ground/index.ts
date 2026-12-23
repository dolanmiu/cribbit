export {
  type Footprint,
  footprintOf,
  type FurnitureSetting,
  groundSize,
  overlaps,
  type PlacedFurniture,
  quarterTurn,
} from "./furniture/footprint";
export { pathCrossings, segmentCrossing } from "./geometry/crossings";
export {
  closestOnPath,
  directionAlong,
  joinPaths,
  type Path,
  pathLength,
  pointAlong,
  reversePath,
  signedArea,
  slicePath,
} from "./geometry/polyline";
export {
  add,
  distance,
  dot,
  heading,
  lerp,
  normalise,
  perpendicular,
  scale,
  sub,
  turnBetween,
  type Vec2,
} from "./geometry/vec2";
export { type Fixture, fixtureEdge, fixtureUnder, stopAtFixtures } from "./lot/fixtures";
export { clampToLot, type Lot } from "./lot/lot";
export { meadowLot } from "./lot/meadowLot";
export {
  flowerPositions,
  gullPerches,
  gardenBed,
  hills,
  meadowGround,
  pathStones,
  pond,
  quay,
  shrubs,
  treePositions,
} from "./meadow/sceneryLayout";
export { findPath } from "./navigation/findPath";
export { type NavBlocker, navBlockers } from "./navigation/navBlockers";
export { isStepBlocked } from "./navigation/navNeighbours";
export { fitOpening, openingRoom, openingSpan } from "./openings/openingFit";
export { type OpeningKind, openingSpecs } from "./openings/openingKind";
export {
  atPiece,
  furnishedHome,
  type FurnishedHome,
  isTaken,
  type TakeSeat,
  unfurnished,
  usedFor,
  type WorldSeat,
} from "./places/furnishedHome";
export {
  chatBench,
  flowerBed,
  needSeat,
  type NeedSeat,
  needSpots,
  pondBeach,
  swimSeat,
} from "./places/needSpots";
export {
  isStation,
  poseAtPiece,
  poseInYard,
  type Station,
  type StationKind,
  stationKinds,
  stations,
} from "./places/stations";
export {
  type Destination,
  type Neighbour,
  type ToolPlace,
  toolPlaceAt,
  visitorPlace,
} from "./places/toolPlaces";
export {
  deskReach,
  deskSize,
  deskSpot,
  meetingPoint,
  outTray,
  standAt,
  taskBoard,
} from "./places/workYard";
export {
  type BuildPlan,
  emptyPlan,
  nextOpeningId,
  type NodeId,
  type Opening,
  type OpeningId,
  openingNear,
  openingsOn,
  type Wall,
  type WallId,
  type WallNode,
  wallsAt,
} from "./plan/buildPlan";
export {
  arrivingIn,
  endNotReached,
  type Journey,
  journeyAt,
  planJourney,
  standingAt,
  type Target,
  targetsAhead,
  walkSeconds,
} from "./walking/journey";
export { groundBlockers, meadowGrounds } from "./walking/meadowGrounds";
export type { Pose } from "./walking/pose";
export { turnToward } from "./walking/walking";
