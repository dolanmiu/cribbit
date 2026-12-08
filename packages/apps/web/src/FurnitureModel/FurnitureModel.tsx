import type { ComponentType } from "react";

import type { FurnitureKind } from "@cribbit/models";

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

/** How each piece in the catalogue is drawn. */
const models: Readonly<Record<FurnitureKind, ComponentType<{ readonly busy: boolean }>>> = {
  bookshelf: Bookshelf,
  "filing-cabinet": FilingCabinet,
  workbench: Workbench,
  letterbox: Letterbox,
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
};

/**
 * One piece of furniture, centred on the ground it covers with its front
 * facing +z, cel-shaded in the meadow's colours. The shop and the work yard
 * both draw with it, so a piece looks the same wherever it stands; turn and
 * place it from outside.
 */
export function FurnitureModel({ kind, busy = false }: FurnitureModelProps) {
  const Model = models[kind];

  return <Model busy={busy} />;
}
