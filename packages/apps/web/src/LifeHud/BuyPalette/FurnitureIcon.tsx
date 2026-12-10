import type { FurnitureKind } from "@cribbit/models";

import { HudIcon } from "../HudIcon";

/** Each piece's glyph, drawn in the HUD's one stroke recipe, as paths on a 24-unit square. */
const glyphs: Readonly<Record<FurnitureKind, readonly string[]>> = {
  bookshelf: [
    "M5.5 4.5h13v15h-13z",
    "M5.5 9.5h13M5.5 14.5h13",
    "M8 7v2.5M10 6.5v3M14 12v2.5M16.5 11.5l-1 3",
  ],
  "filing-cabinet": [
    "M6.5 4.5h11v15h-11z",
    "M6.5 9.5h11M6.5 14.5h11",
    "M10.5 7h3M10.5 12h3M10.5 17h3",
  ],
  workbench: ["M4 10.5h16", "M6 10.5v8M18 10.5v8", "M8 10.5V8h5v2.5", "M16.5 10.5V6.5"],
  letterbox: [
    "M12 19.5v-7",
    "M7.5 12.5h9v-3a3 3 0 0 0-3-3h-3a3 3 0 0 0-3 3z",
    "M16.5 9V5h2.5v2h-2.5",
  ],
  "kanban-board": [
    "M4.5 5.5h15v10h-15z",
    "M9.5 5.5v10M14.5 5.5v10",
    "M6 8h2M11 8h2M11 10.5h2M16 8h2",
    "M7 15.5v4M17 15.5v4",
  ],
  whiteboard: ["M4.5 5.5h15v10h-15z", "M7 12l2.5-3 2 2 3-4", "M9 17.5h6", "M7 15.5v4M17 15.5v4"],
  calendar: ["M5.5 6.5h13v13h-13z", "M5.5 10.5h13", "M9 4.5v4M15 4.5v4", "M9 14h2M13 14h2M9 17h2"],
  bed: [
    "M4 17.5v-5h16v5",
    "M4 19v-1.5M20 19v-1.5",
    "M4 12.5V8.5",
    "M6 12.5v-2a1.5 1.5 0 0 1 1.5-1.5h3v3.5",
    "M12 12.5V10h8v2.5",
  ],
  "snack-table": ["M5 10h14", "M12 10v9M9 19h6", "M9 10a3 3 0 0 1 6 0"],
  armchair: [
    "M6.5 12.5V7.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v5",
    "M4.5 11.5h2.5v4h10v-4h2.5v6h-15z",
    "M6 17.5v2M18 17.5v2",
  ],
  bathtub: [
    "M3.5 11.5h17",
    "M5 11.5v3a4 4 0 0 0 4 4h6a4 4 0 0 0 4-4v-3",
    "M6.5 11.5V6a1.5 1.5 0 0 1 3 0",
    "M7.5 20l1-1.5M16.5 20l-1-1.5",
  ],
  "toy-chest": ["M4.5 11.5h15v8h-15z", "M4.5 11.5l1.5-4h12l1.5 4", "M10.5 15h3"],
  "tea-table": [
    "M4 13.5h16",
    "M6.5 13.5l-1 5M17.5 13.5l1 5",
    "M9 13.5v-2.5a3 3 0 0 1 6 0v2.5",
    "M15 11.5h2",
  ],
  beanbag: ["M5 17.5c-1-4 1.5-9 7-9s8 5 7 9c-1.5 1.5-12.5 1.5-14 0Z", "M9.5 12.5c1.5 1 3.5 1 5 0"],
  "potted-plant": [
    "M7.5 13.5h9l-1.5 6h-6z",
    "M12 13.5V8",
    "M12 10c-1-3-4-3.5-5.5-3 .5 2.5 3 3.5 5.5 3Z",
    "M12 8.5c1-3 4-3.5 5.5-3-.5 2.5-3 3.5-5.5 3Z",
  ],
  rug: ["M4 12a8 5 0 1 0 16 0a8 5 0 1 0-16 0", "M8 12a4 2.5 0 1 0 8 0a4 2.5 0 1 0-8 0"],
};

/** The glyph for a piece in the catalogue. */
export const FurnitureIcon = ({ kind }: { readonly kind: FurnitureKind }) => {
  return (
    <HudIcon>
      {glyphs[kind].map((path) => (
        <path d={path} key={path} />
      ))}
    </HudIcon>
  );
};
