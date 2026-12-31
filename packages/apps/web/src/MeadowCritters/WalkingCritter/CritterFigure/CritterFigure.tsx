import type { ComponentType } from "react";

import type { CritterSpecies } from "@punktown/models";

import { Bear } from "./Bear/Bear";
import { Frog } from "./Frog/Frog";
import { Rabbit } from "./Rabbit/Rabbit";

const figures: Readonly<Record<CritterSpecies, ComponentType>> = {
  frog: Frog,
  rabbit: Rabbit,
  bear: Bear,
};

/**
 * A critter's body in the meadow, standing on the origin and facing +z. Each
 * species matches its portrait in the tray, so a critter is the same character
 * in both places.
 */
export const CritterFigure = ({ species }: { readonly species: CritterSpecies }) => {
  const Figure = figures[species];

  return <Figure />;
};
