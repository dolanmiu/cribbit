import type { Drum } from "@punktown/crib/ground";

import { townColours } from "../look/paints";
import { blob } from "../sheet/shapes";
import { litPane, type Sheets, type Vec3 } from "../sheet/sheet";
import { domed } from "./caps";
import { aboutDrum, facets, ring } from "./ring";

/** How many bands of tiles or panes go up a dome, and how many ribs go round it. */
const made = { bands: 7, ribs: 10, rib: 0.035, proud: 0.014 } as const;

/** How brightly a dome of glass glows at night: less than a window, since so much more of it does. */
const glow = 0.55;

const wholeTurn = Math.PI * 2;

/**
 * A dome over a round tower, with ribs up it and a little glazed lantern on
 * top. In glass it's a winter garden, all lit up at night.
 */
export const raiseDome = (
  sheets: Sheets,
  drum: Drum,
  top: number,
  { colour, isGlass }: { readonly colour: string; readonly isGlass: boolean },
): void => {
  const radius = drum.radius + domed.over;
  const high = radius * domed.tall;
  const { copper, enamel, gold, glass, trim } = townColours;
  const on = (turn: number, up: number, proud = 0): Vec3 =>
    aboutDrum(drum, turn, top + (high + proud) * Math.sin(up), (radius + proud) * Math.cos(up));
  const looks = (turn: number, up: number): Vec3 => [
    Math.cos(turn) * Math.cos(up),
    Math.sin(up),
    Math.sin(turn) * Math.cos(up),
  ];
  /** A piece of the dome between two angles round it and two up it, shaded as one curve with the rest. */
  const piece = (
    [a, b]: readonly [number, number],
    [low, up]: readonly [number, number],
    proud: number,
    face: { readonly stuff: "tiles" | "glass" | "plain"; readonly colour: string },
  ) => {
    const ways = [
      [a, low],
      [b, low],
      [b, up],
      [a, up],
    ] as const;

    sheets.face(face.stuff, {
      corners: ways.map(([turn, at]) => on(turn, at, proud)),
      facing: looks((a + b) / 2, (low + up) / 2),
      colour: face.colour,
      normals: ways.map(([turn, at]) => looks(turn, at)),
      uvs:
        face.stuff === "glass"
          ? litPane(glow)
          : ways.map(([turn, at]) => [turn * radius, at * radius]),
      solid: true,
    });
  };
  const bandAt = (band: number) => (band / made.bands) * domed.opens;
  const skin = isGlass
    ? ({ stuff: "glass", colour: townColours.glasshouse } as const)
    : ({ stuff: "tiles", colour } as const);
  const ribbed = { stuff: "plain", colour: isGlass ? enamel : gold } as const;

  for (let band = 0; band < made.bands; band += 1) {
    const span = [bandAt(band), bandAt(band + 1)] as const;

    for (let facet = 0; facet < facets; facet += 1) {
      piece([(facet / facets) * wholeTurn, ((facet + 1) / facets) * wholeTurn], span, 0, skin);
    }

    for (let rib = 0; rib < made.ribs; rib += 1) {
      const turn = (rib / made.ribs) * wholeTurn;
      const half = made.rib / 2 / radius;

      piece([turn - half, turn + half], span, made.proud, ribbed);
    }
  }

  if (isGlass) {
    // Glazing bars round it, level with each other.
    for (const at of [0.42, 0.84]) {
      for (let facet = 0; facet < facets; facet += 1) {
        piece(
          [(facet / facets) * wholeTurn, ((facet + 1) / facets) * wholeTurn],
          [at - 0.022, at + 0.022],
          made.proud,
          ribbed,
        );
      }
    }
  }

  const neck = radius * Math.cos(domed.opens);
  const sill = top + high * Math.sin(domed.opens);
  const band = (from: readonly [number, number], to: readonly [number, number], hue: string) =>
    ring(sheets, drum, {
      from: { y: from[0], radius: from[1] },
      to: { y: to[0], radius: to[1] },
      stuff: "plain",
      colour: hue,
    });

  band([top - 0.03, radius + 0.03], [top + 0.04, radius + 0.03], trim);
  band([top + 0.04, radius + 0.03], [top + 0.04, radius - 0.02], trim);
  band([sill - 0.02, neck + 0.05], [sill + 0.03, neck + 0.05], copper);
  band([sill + 0.03, neck + 0.05], [sill + 0.03, neck - 0.03], copper);
  ring(sheets, drum, {
    from: { y: sill + 0.03, radius: neck - 0.02 },
    to: { y: sill + domed.lantern, radius: neck - 0.02 },
    stuff: "glass",
    colour: glass,
    lit: 1,
  });
  band([sill + domed.lantern, neck + 0.05], [sill + domed.lantern + domed.cap, 0], copper);
  blob(sheets, aboutDrum(drum, 0, sill + domed.lantern + domed.cap + 0.02, 0), 0.04, gold);
};
