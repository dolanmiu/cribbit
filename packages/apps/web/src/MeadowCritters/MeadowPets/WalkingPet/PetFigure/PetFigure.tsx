import type { RefObject } from "react";
import type { Group } from "three";

import type { PetCoat, PetSpecies } from "@punktown/models";

import { Cat } from "./Cat";
import { Dog } from "./Dog";

type PetFigureProps = {
  readonly species: PetSpecies;
  readonly coat: PetCoat;
  readonly tail: RefObject<Group | null>;
};

/** A pet's body in the meadow, standing on the origin and facing +z, in its coat. */
export const PetFigure = ({ species, coat, tail }: PetFigureProps) => {
  return species === "cat" ? <Cat coat={coat} tail={tail} /> : <Dog coat={coat} tail={tail} />;
};
