import type { PetSupplyKind } from "@punktown/models";

import { aquaticPlantGlyphs } from "./aquaticPlantGlyphs";
import { HudIcon } from "./HudIcon";
import { petGoodsGlyphs } from "./petGoodsGlyphs";

/**
 * Every pet supply's glyph, gathered from the plants' and the pets' tables.
 * Typing the whole as a record of every kind means a supply added to the shop
 * without a glyph fails the build rather than showing an empty tile.
 */
const glyphs: Readonly<Record<PetSupplyKind, readonly string[]>> = {
  ...aquaticPlantGlyphs,
  ...petGoodsGlyphs,
};

/** The glyph for something from the pet shop, in the HUD's one stroke recipe. */
export const PetSupplyIcon = ({ kind }: { readonly kind: PetSupplyKind }) => {
  return (
    <HudIcon>
      {glyphs[kind].map((path) => (
        <path d={path} key={path} />
      ))}
    </HudIcon>
  );
};
