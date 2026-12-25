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
export { type Area, clampToLot } from "./lot/lot";
export { meadowLot } from "./lot/meadowLot";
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
  benchLength,
  type BreakKind,
  needPoses,
  type NeedSeat,
  type NeedSpot,
  picnicTableSize,
  seatAt,
} from "./places/needSpots";
export {
  isStation,
  poseAtPiece,
  poseInYard,
  type Station,
  type StationKind,
  stationKinds,
} from "./places/stations";
export {
  type Destination,
  type Neighbour,
  type ToolGround,
  type ToolPlace,
  toolPlaceAt,
  visitorPlace,
} from "./places/toolPlaces";
export { deskReach, deskSize, standAt, type YardFitting } from "./places/workYard";
export { errandAt, errandSpot } from "./places/errandSpot";
export { floorsUnder } from "./places/openPlots";
export { deskIn, type DeskPlace, type MeadowTree, type Yard, yardOf } from "./places/yard";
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
export { critterReach, householdScale, toScale } from "./scale";
export {
  type Flight,
  flightSteps,
  flightWidth,
  onFlight,
  sharesOf,
  wayOver,
  wellFrom,
} from "./stairs/flight";
export { isOnFlight, isOver, type Patch, wellOf } from "./stairs/flightGround";
export { noStairs, type Stairs, stairsOf } from "./stairs/stairs";
export { areasAt, groupsOf, housesOf, openMeadow, type TownArea } from "./town/areas";
export { type Doorway, doorwaysOf } from "./town/doorways";
export { type Drum, drumArc, drumFront, drumOf } from "./town/drums";
export { meadowGrid } from "./town/grid/meadowGrid";
export { chanceOf } from "./town/grid/random";
export {
  oppositeSide,
  outOf,
  type Plot,
  plotAt,
  type PlotId,
  type Side,
  sideEnds,
  sides,
  type TownGrid,
} from "./town/grid/townGrid";
export { bareHome, type HomePlan, isWalled, standingPlan } from "./town/homePlan";
export { isAfloat, shoreOf } from "./town/shore";
export {
  apart,
  onStorey,
  onTheirFloors,
  plotUnder,
  type Spot,
  storeyHeight,
  storeyOf,
} from "./town/storeys";
export {
  type Block,
  type BlockId,
  blockId,
  blockOf,
  emptyTown,
  heightOf,
  isBuilt,
  isDry,
  isJoined,
  isLand,
  isPaved,
  type Look,
  lookAt,
  mostStoreys,
  type Town,
  townOf,
} from "./town/town";
export { wallHalf } from "./town/walls";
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
export { cribFloors, groundWith, meadowGrounds, type WalkedFloors } from "./walking/meadowGrounds";
export type { Pose } from "./walking/pose";
export { turnToward } from "./walking/walking";
