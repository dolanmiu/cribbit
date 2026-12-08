import type { ComponentType } from "react";

import type { FurnitureKind } from "@cribbit/models";

import { Calendar } from "./Calendar/Calendar";
import { PottedPlant, Rug } from "./GardenPieces/GardenPieces";
import {
  Armchair,
  Bathtub,
  Beanbag,
  Bed,
  SnackTable,
  TeaTable,
  ToyChest,
} from "./HomePieces/HomePieces";
import { Bookshelf, FilingCabinet, Letterbox, Workbench } from "./WorkPieces/WorkPieces";

/** What a piece is drawn from: whether it's in use, and what its hooks show, by hook. */
type PieceProps = {
  readonly busy: boolean;
  readonly shows: Readonly<Record<string, string>>;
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
  "potted-plant": PottedPlant,
  rug: Rug,
};

type FurnitureModelProps = {
  readonly kind: FurnitureKind;
  /** Whether a critter is using it, which some pieces show. */
  readonly busy?: boolean;
  /** What its hooks show, by hook, for the pieces an agent can wire up. */
  readonly shows?: Readonly<Record<string, string>>;
};

/** Nothing wired up. */
const nothingShown: Readonly<Record<string, string>> = {};

/**
 * One piece of furniture, centred on the ground it covers with its front
 * facing +z, cel-shaded in the meadow's colours. The shop and the work yard
 * both draw with it, so a piece looks the same wherever it stands; turn and
 * place it from outside. Pieces with hooks show whatever an agent wired them
 * up to.
 */
export const FurnitureModel = ({
  kind,
  busy = false,
  shows = nothingShown,
}: FurnitureModelProps) => {
  const Model = models[kind];

  return <Model busy={busy} shows={shows} />;
};
