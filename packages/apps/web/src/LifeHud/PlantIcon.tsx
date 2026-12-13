import type { PetSupplyKind } from "@cribbit/models";

import { HudIcon } from "./HudIcon";

/**
 * Each pet supply's glyph, as paths on the HUD's 24-unit square. Typing the
 * whole as a record of every kind means a supply added to the shop without a
 * glyph fails the build rather than showing an empty tile. Each plant is drawn
 * as it grows, so ribbons, whorls and a floating pad tell them apart.
 */
const glyphs: Readonly<Record<PetSupplyKind, readonly string[]>> = {
  eelgrass: [
    "M6.5 20h11",
    "M9 20c-.6-4.6.9-9.4-1.6-15",
    "M12 20c0-5.2 1.4-9.6 3.4-15.4",
    "M15 20c.4-3.8-.8-7.6 1.6-11.6",
  ],
  hornwort: [
    "M8 20h8",
    "M12 20V4",
    "M12 7.5 9 5.8M12 7.5l3-1.7M12 11.5 8.3 9.6M12 11.5l3.7-1.9M12 15.5l-4-2M12 15.5l4-2",
  ],
  "red-ludwigia": [
    "M7 20h10",
    "M10 20V6M14 20V9",
    "M10 9.5c-1.9 0-3-1-3.2-2.4 1.6 0 2.8.9 3.2 2.4Zm0 0c1.9 0 3-1 3.2-2.4-1.6 0-2.8.9-3.2 2.4Z",
    "M10 14.5c-1.9 0-3-1-3.2-2.4 1.6 0 2.8.9 3.2 2.4Z",
    "M14 12.5c1.9 0 3-1 3.2-2.4-1.6 0-2.8.9-3.2 2.4Zm0 4c1.9 0 3-1 3.2-2.4-1.6 0-2.8.9-3.2 2.4Z",
  ],
  "amazon-sword": [
    "M8.5 20h7",
    "M12 20c-3.8-2-5.8-6.6-5-11.8 2.9 2.8 4.8 6.8 5 11.8Z",
    "M12 20c3.8-2 5.8-6.6 5-11.8-2.9 2.8-4.8 6.8-5 11.8Z",
    "M12 20c-1-4.4-1-9.2 0-14.4 1 5.2 1 10 0 14.4Z",
  ],
  "java-fern": [
    "M3.5 19.5c3.5-1.6 13.5-1.6 17 0",
    "M9 18.3c-2.2-3-2.4-7.4-.2-10.8 1.8 3.2 1.8 7.4.2 10.8Z",
    "M13.5 18.2c.8-4 2.9-6.4 5.4-7.4.1 3.2-2 6.2-5.4 7.4Z",
  ],
  "moss-ball": [
    "M6 14a6 6 0 1 0 12 0a6 6 0 1 0-12 0",
    "M9.2 11.6l1 .9M13.2 10.6l.4 1.2M14.8 14.6l1.1.4M10 16.1l.8-.7",
  ],
  "water-lily": [
    "M3.5 16.5c0 2 3.8 3.5 8.5 3.5s8.5-1.5 8.5-3.5c0-1.2-1.3-2.2-3.4-2.9L12 16.5l-1.6-3.4c-4 .3-6.9 1.7-6.9 3.4Z",
    "M12 13c-1.6-1.6-1.6-4.3 0-6.5 1.6 2.2 1.6 4.9 0 6.5Z",
    "M12 13c-2.3-.2-3.9-2-3.9-4.2 2.1.2 3.7 1.9 3.9 4.2Zm0 0c2.3-.2 3.9-2 3.9-4.2-2.1.2-3.7 1.9-3.9 4.2Z",
  ],
};

/** The glyph for something from the pet shop, in the HUD's one stroke recipe. */
export const PlantIcon = ({ kind }: { readonly kind: PetSupplyKind }) => {
  return (
    <HudIcon>
      {glyphs[kind].map((path) => (
        <path d={path} key={path} />
      ))}
    </HudIcon>
  );
};
