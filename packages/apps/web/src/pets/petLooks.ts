import type { PetCoat, PetSpecies } from "@punktown/models";

/**
 * How a coat looks: its fur, the markings over it (a tabby's stripes, a
 * calico's patches, a spotty dog's spots, a golden dog's ears), a second
 * colour for a calico's dark patches, its paler belly and muzzle, and how
 * the HUD shows it, as a swatch behind the pet's face drawn in `ink`.
 */
export type CoatLook = {
  readonly fur: string;
  readonly markings: string;
  readonly accent: string;
  readonly belly: string;
  readonly swatch: string;
  readonly ink: string;
};

/** Each coat's look, in the meadow's soft, chalky palette. */
export const coatLooks: Readonly<Record<PetCoat, CoatLook>> = {
  ginger: {
    fur: "#e39a52",
    markings: "#c4763a",
    accent: "#c4763a",
    belly: "#f7e0c4",
    swatch: "#f6d2a8",
    ink: "#7e4720",
  },
  tabby: {
    fur: "#9aa0a6",
    markings: "#666c73",
    accent: "#666c73",
    belly: "#e6e6e2",
    swatch: "#d6d9dc",
    ink: "#454b52",
  },
  black: {
    fur: "#3d3c43",
    markings: "#2b2a30",
    accent: "#2b2a30",
    belly: "#5a5961",
    swatch: "#d3d0dc",
    ink: "#2b2a30",
  },
  calico: {
    fur: "#f4ede2",
    markings: "#d98a43",
    accent: "#4a4444",
    belly: "#fffaf2",
    swatch: "#f3dfc6",
    ink: "#7e4720",
  },
  golden: {
    fur: "#e2b469",
    markings: "#c99449",
    accent: "#c99449",
    belly: "#f5e2bd",
    swatch: "#f6e2b5",
    ink: "#735220",
  },
  chocolate: {
    fur: "#7a4e33",
    markings: "#5c3825",
    accent: "#5c3825",
    belly: "#9b6a4b",
    swatch: "#e4cdb9",
    ink: "#5c3825",
  },
  spotty: {
    fur: "#f6f3ec",
    markings: "#3e3b3b",
    accent: "#3e3b3b",
    belly: "#ffffff",
    swatch: "#e6e2da",
    ink: "#3e3b3b",
  },
  shiba: {
    fur: "#d7793a",
    markings: "#b95f27",
    accent: "#b95f27",
    belly: "#f7ead8",
    swatch: "#f4cfae",
    ink: "#7e3a14",
  },
};

/** How tall each kind stands to the tips of its ears, for a cue to float over it. */
export const petHeights: Readonly<Record<PetSpecies, number>> = { cat: 0.5, dog: 0.62 };
