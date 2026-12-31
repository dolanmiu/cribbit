import type { GroceryKind } from "@punktown/models";

import { freshGroceryGlyphs } from "./freshGroceryGlyphs";
import { HudIcon } from "./HudIcon";
import { shelfGroceryGlyphs } from "./shelfGroceryGlyphs";

/**
 * Every grocery's glyph, gathered from the fresh and shelved aisles' tables.
 * Typing the whole as a record of every kind means a grocery added to the shop
 * without a glyph fails the build rather than showing an empty tile.
 */
const glyphs: Readonly<Record<GroceryKind, readonly string[]>> = {
  ...freshGroceryGlyphs,
  ...shelfGroceryGlyphs,
};

/**
 * The glyph for a grocery, drawn in the HUD's one stroke recipe so the shop and
 * the larder read as the same hand-inked family as the furniture catalogue.
 */
export const GroceryIcon = ({ kind }: { readonly kind: GroceryKind }) => {
  return (
    <HudIcon>
      {glyphs[kind].map((path) => (
        <path d={path} key={path} />
      ))}
    </HudIcon>
  );
};
