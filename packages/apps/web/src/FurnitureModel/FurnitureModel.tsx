import type { ComponentType } from "react";

import type { Board, Sheet } from "@punktown/crib";
import type { FurnitureKind } from "@punktown/models";

import { Basin, TowelRail } from "./BathroomPieces/Grooming";
import { Bathtub, Shower } from "./BathroomPieces/Washing";
import { Calendar } from "./Calendar/Calendar";
import { PottedPlant, Rug } from "./GardenPieces/GardenPieces";
import {
  Armchair,
  Beanbag,
  Bed,
  SnackTable,
  Sofa,
  TeaTable,
  ToyChest,
} from "./HomePieces/HomePieces";
import { KanbanBoard } from "./KanbanBoard/KanbanBoard";
import { Freezer, Fridge } from "./KitchenPieces/ColdStorage";
import { Microwave, Oven, Stove } from "./KitchenPieces/Cookers";
import { DiningTable, Sink } from "./KitchenPieces/Dining";
import { Pantry } from "./KitchenPieces/Pantry";
import { KitchenCounter, StandMixer } from "./KitchenPieces/Worktops";
import { PoolTable } from "./PlayPieces/PoolTable";
import { SwimmingPool } from "./PlayPieces/SwimmingPool";
import { Television } from "./PlayPieces/Television";
import { Aquarium, Fishbowl, FishTank } from "./TankPieces/Aquariums";
import type { TankLook } from "./TankPieces/tankLook";
import { MossJar, Terrarium, Vivarium } from "./TankPieces/Terrariums";
import {
  BirdBath,
  GardenGnome,
  Spyglass,
  StoneLantern,
  Sundial,
  WateringCan,
} from "./Treasures/Treasures";
import { Whiteboard } from "./Whiteboard/Whiteboard";
import { Bookshelf, FilingCabinet, Letterbox, Workbench } from "./WorkPieces/WorkPieces";

/**
 * What a piece is drawn from: whether it's in use, what its hooks show, by
 * hook, the board or diagrams it keeps, if it's a kanban board or a
 * whiteboard, and how well kept it looks, if it's a tank.
 */
type PieceProps = {
  readonly busy: boolean;
  readonly shows: Readonly<Record<string, string>>;
  readonly board: Board | null;
  readonly diagrams: readonly Sheet[] | null;
  readonly tank: TankLook | null;
};

/** How each piece in the catalogue is drawn. */
const models: Readonly<Record<FurnitureKind, ComponentType<PieceProps>>> = {
  bookshelf: Bookshelf,
  "filing-cabinet": FilingCabinet,
  workbench: Workbench,
  letterbox: Letterbox,
  calendar: Calendar,
  bed: Bed,
  "snack-table": SnackTable,
  armchair: Armchair,
  bathtub: Bathtub,
  "toy-chest": ToyChest,
  "tea-table": TeaTable,
  beanbag: Beanbag,
  sofa: Sofa,
  tv: Television,
  "pool-table": PoolTable,
  "swimming-pool": SwimmingPool,
  "potted-plant": PottedPlant,
  rug: Rug,
  "kanban-board": KanbanBoard,
  whiteboard: Whiteboard,
  "watering-can": WateringCan,
  "garden-gnome": GardenGnome,
  sundial: Sundial,
  spyglass: Spyglass,
  "bird-bath": BirdBath,
  "stone-lantern": StoneLantern,
  fridge: Fridge,
  freezer: Freezer,
  pantry: Pantry,
  "kitchen-counter": KitchenCounter,
  mixer: StandMixer,
  stove: Stove,
  oven: Oven,
  microwave: Microwave,
  sink: Sink,
  "dining-table": DiningTable,
  shower: Shower,
  basin: Basin,
  "towel-rail": TowelRail,
  fishbowl: Fishbowl,
  "fish-tank": FishTank,
  aquarium: Aquarium,
  "moss-jar": MossJar,
  terrarium: Terrarium,
  vivarium: Vivarium,
};

type FurnitureModelProps = {
  readonly kind: FurnitureKind;
  /** Whether a critter is using it, which some pieces show. */
  readonly busy?: boolean;
  /** What its hooks show, by hook, for the pieces an agent can wire up. */
  readonly shows?: Readonly<Record<string, string>>;
  /** The board it keeps, for a kanban board: Buy mode shows one blank. */
  readonly board?: Board | null;
  /** The diagrams drawn on it, for a whiteboard: Buy mode shows one blank. */
  readonly diagrams?: readonly Sheet[] | null;
  /** How well kept it looks, for a tank: Buy mode shows one freshly set up. */
  readonly tank?: TankLook | null;
};

/** Nothing wired up. */
const nothingShown: Readonly<Record<string, string>> = {};

/**
 * One piece of furniture, centred on the ground it covers with its front
 * facing +z, cel-shaded in the meadow's colours. Buy mode and the work yard
 * both draw with it, so a piece looks the same wherever it stands; turn and
 * place it from outside. Pieces with hooks show whatever an agent wired them
 * up to, a kanban board the cards agents keep on it, a whiteboard the
 * diagram they drew on it last, and a tank how well it has been kept.
 */
export const FurnitureModel = ({
  kind,
  busy = false,
  shows = nothingShown,
  board = null,
  diagrams = null,
  tank = null,
}: FurnitureModelProps) => {
  const Model = models[kind];

  return <Model board={board} busy={busy} diagrams={diagrams} shows={shows} tank={tank} />;
};
