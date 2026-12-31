import type { Drum, Look } from "@punktown/crib/ground";

import { paintLooks, townColours, wallsOf } from "../look/paints";
import { box } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";
import { townSize } from "../size";
import { type Cap, coneHigh } from "./caps";
import { raiseDome } from "./domes";
import { disc, facets, ring, standOnDrum } from "./ring";

const cone = { over: 0.17, drop: 0.07, flare: 0.36, flareAt: 0.6 } as const;

/** What's left of a roof where a narrower tower goes on up through it. */
const skirtHigh = 0.46;

/** The edge of a round roof: its pale fascia, and the underside back to the wall. */
const eaves = (sheets: Sheets, drum: Drum, top: number, radius: number): void => {
  const [high, low] = [top - cone.drop, top - cone.drop - townSize.roof.thick];

  ring(sheets, drum, {
    from: { y: low, radius },
    to: { y: high, radius },
    stuff: "plain",
    colour: townColours.trim,
  });
  ring(sheets, drum, {
    from: { y: low, radius },
    to: { y: low, radius: drum.radius - 0.01 },
    stuff: "plain",
    colour: townColours.trim,
    inward: true,
  });
};

/** A tower's roof: a witch's hat, flaring where it hangs over the wall. */
const raiseCone = (sheets: Sheets, drum: Drum, look: Look, top: number): void => {
  const wide = drum.radius + cone.over;
  const colour = paintLooks[look.paint].roof;
  const high = coneHigh(drum.radius);
  const knee = { y: top + cone.flare * drum.radius, radius: wide * cone.flareAt };

  eaves(sheets, drum, top, wide);
  ring(sheets, drum, {
    from: { y: top - cone.drop, radius: wide },
    to: knee,
    stuff: "tiles",
    colour,
  });
  ring(sheets, drum, { from: knee, to: { y: top + high, radius: 0 }, stuff: "tiles", colour });
};

/** Whatever a tower has over it: a hat of tiles, or a dome of tiles or glass. */
export const raiseCap = (sheets: Sheets, drum: Drum, look: Look, top: number, cap: Cap): void => {
  if (cap === "cone") {
    raiseCone(sheets, drum, look, top);
  } else {
    raiseDome(sheets, drum, top, {
      colour: paintLooks[look.paint].roof,
      isGlass: cap === "glass",
    });
  }
};

/** A skirt of roof round the foot of a narrower tower standing on this one. */
export const raiseSkirt = (
  sheets: Sheets,
  drum: Drum,
  inner: number,
  look: Look,
  top: number,
): void => {
  const wide = drum.radius + cone.over;

  eaves(sheets, drum, top, wide);
  ring(sheets, drum, {
    from: { y: top - cone.drop, radius: wide },
    to: { y: top + skirtHigh, radius: inner - 0.02 },
    stuff: "tiles",
    colour: paintLooks[look.paint].roof,
  });
};

/** How a wall is topped for defending: how far it stands out, and how high its parapet and its merlons are. */
export const battlement = {
  out: 0.12,
  back: 0.05,
  parapet: 0.15,
  merlon: 0.17,
  corbel: { deep: 0.12, wide: 0.08 },
} as const;

/** A keep's top: a ring of battlements standing out on corbels, round a floor to stand on. */
export const raiseCrown = (sheets: Sheets, drum: Drum, look: Look, top: number): void => {
  const { out, back, parapet, merlon, corbel } = battlement;
  const { stuff, colour } = wallsOf(look);
  const [outer, inner] = [drum.radius + out, drum.radius - back];
  const foot = top - 0.09;
  const isMerlon = (facet: number) => facet % 2 === 0;
  const walls = (from: number, to: number, isThere?: (facet: number) => boolean) => {
    ring(sheets, drum, {
      from: { y: from, radius: outer },
      to: { y: to, radius: outer },
      stuff,
      colour,
      isThere,
    });
    ring(sheets, drum, {
      from: { y: Math.max(from, top), radius: inner },
      to: { y: to, radius: inner },
      stuff,
      colour,
      inward: true,
      isThere,
    });
    ring(sheets, drum, {
      from: { y: to, radius: outer },
      to: { y: to, radius: inner },
      stuff: "plain",
      colour: townColours.battlement,
      isThere,
    });
  };

  disc(sheets, drum, top, inner + 0.01, townColours.turf, "turf");
  ring(sheets, drum, {
    from: { y: foot, radius: outer },
    to: { y: foot, radius: drum.radius - 0.01 },
    stuff: "plain",
    colour,
    inward: true,
  });
  walls(foot, top + parapet);
  walls(top + parapet, top + parapet + merlon, isMerlon);

  for (let facet = 0; facet < facets; facet += 1) {
    const turn = ((facet + 0.5) / facets) * Math.PI * 2;
    const stand = standOnDrum(drum, turn);

    box(sheets, stand, {
      along: [-corbel.wide / 2, corbel.wide / 2],
      up: [foot - corbel.deep, foot],
      out: [-0.01, out * 0.75],
      colour: townColours.battlement,
      without: ["back", "top"],
    });

    if (isMerlon(facet)) {
      // The ends of each merlon, which the rings leave open.
      for (const edge of [facet, facet + 1]) {
        const at = standOnDrum({ ...drum, radius: outer }, (edge / facets) * Math.PI * 2);

        box(sheets, at, {
          along: [-0.004, 0.004],
          up: [top + parapet, top + parapet + merlon],
          out: [inner - outer, 0],
          colour: townColours.battlement,
          without: ["bottom"],
        });
      }
    }
  }
};
