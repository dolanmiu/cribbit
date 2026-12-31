import {
  type Block,
  type Drum,
  drumFront,
  drumOf,
  isBuilt,
  isLand,
  lookAt,
  normalise,
  sides,
  sub,
  type Vec2,
} from "@punktown/crib/ground";

import { wellsOn } from "../floors/wells";
import { townColours, wallsOf } from "../look/paints";
import { plantRoof } from "../roofs/roofGarden";
import { onFloor, roundWall, type Sheets } from "../sheet/sheet";
import { crownOf, footOf, townSize } from "../size";
import { cutTops } from "../walls/cutTops";
import { ledge } from "../walls/ledges";
import type { Site } from "../walls/raiseWalls";
import type { Standing } from "../walls/wallRun";
import { capOver } from "./caps";
import { aboveDoor, doorCase, fitOnDrum } from "./drumFittings";
import { raiseCap, raiseCrown, raiseSkirt } from "./drumTops";
import { cutRound, type Gap, ring, roundLedge } from "./ring";

const { wall, sliver, band, footing } = townSize;

/**
 * Where a turret with nothing under it is held up from: a corbel tapering
 * back to whatever it's built against, or a pillar of its own if it's by
 * itself.
 */
const holdUp = (sheets: Sheets, { grid, town }: Site, { plot, storey }: Block): void => {
  const drum = drumOf(grid, town, plot, storey);
  const { beside, middle } = grid.plots[plot];
  const top = footOf(storey);
  const against = beside.filter((next) =>
    [storey, storey - 1].some((at) => isBuilt(town, next, at)),
  );
  const towards = against.reduce<Vec2>(
    (sum, next) => ({
      x: sum.x + (grid.plots[next ?? plot].middle.x - middle.x) / against.length,
      z: sum.z + (grid.plots[next ?? plot].middle.z - middle.z) / against.length,
    }),
    { x: 0, z: 0 },
  );
  const reach = Math.hypot(towards.x, towards.z);
  // Leaning in to the wall it's on, step by step, on its way down.
  const steps = [
    { down: 0, radius: 1 },
    { down: 0.2, radius: 0.86 },
    { down: 0.42, radius: 0.6 },
    { down: 0.64, radius: 0.3 },
    { down: 0.82, radius: 0.12 },
  ];
  const lean = reach < 1e-6 ? 0 : (drum.radius * 0.9) / reach;
  const { stuff, colour } = wallsOf(lookAt(town, plot, storey) ?? fallback);

  for (const [index, from] of steps.slice(1).entries()) {
    const above = steps[index];
    const shift = (1 - (from.radius + above.radius) / 2) * lean;

    ring(
      sheets,
      { ...drum, at: { x: middle.x + towards.x * shift, z: middle.z + towards.z * shift } },
      {
        from: { y: top - from.down, radius: drum.radius * from.radius },
        to: { y: top - above.down, radius: drum.radius * above.radius },
        stuff,
        colour,
      },
    );
  }

  if (against.length > 0) {
    return;
  }

  let floor = storey - 1;

  while (floor > 0 && !isBuilt(town, plot, floor - 1)) {
    floor -= 1;
  }

  const foot = floor > 0 ? footOf(floor) : isLand(town, plot) ? townSize.sunk : townSize.seabed;

  ring(sheets, drum, {
    from: { y: foot, radius: 0.16 },
    to: { y: top - 0.5, radius: 0.16 },
    stuff: "stone",
    colour: townColours.quay,
  });
};

const fallback = { shape: "keep", paint: "stone", round: true, battlements: true } as const;

/** The gaps a ground floor drum has for its doors. */
const doorGaps = ({ grid, fittings }: Site, plot: number, radius: number): Gap[] => {
  return sides
    .filter((side) =>
      fittings(0, plot, side).some(({ kind }) => kind === "door" || kind === "gate"),
    )
    .map((side) => ({ turn: drumFront(grid, plot, side), half: doorCase(radius) }));
};

/** The round storeys that stand one on another over and under one of them. */
const roundStoreys = (town: Site["town"], { plot, storey }: Block): Standing => {
  let [from, to] = [storey, storey + 1];

  while (lookAt(town, plot, from - 1)?.round === true) {
    from -= 1;
  }

  while (lookAt(town, plot, to)?.round === true) {
    to += 1;
  }

  return { from, to };
};

/** The places to plant on top of a keep, a third of the way round from each other. */
const spotsOn = ({ at, radius }: Drum): Vec2[] =>
  [0.4, 2.5, 4.6].map((turn) => ({
    x: at.x + Math.cos(turn) * radius * 0.5,
    z: at.z + Math.sin(turn) * radius * 0.5,
  }));

/** Puts up one storey of a round tower or keep, and whatever tops it. */
export const raiseDrum = (sheets: Sheets, site: Site, block: Block): void => {
  const { grid, town } = site;
  const { plot, storey } = block;
  const look = lookAt(town, plot, storey);

  if (look === null || !look.round) {
    return;
  }

  const drum = drumOf(grid, town, plot, storey);
  const above = lookAt(town, plot, storey + 1);
  const { stuff, colour } = wallsOf(look);
  const isAshore = isLand(town, plot);
  const top = footOf(storey + 1) - sliver;
  const foot = storey > 0 ? footOf(storey) - sliver : townSize.sunk;
  const { radius } = drum;
  const gaps = storey === 0 ? doorGaps(site, plot, radius) : [];

  if (storey > 0 && !isBuilt(town, plot, storey - 1)) {
    sheets.wall(onFloor(storey));
    holdUp(sheets, site, block);
  }

  const { from, to } = roundStoreys(town, block);

  sheets.wall(roundWall(({ x, z }) => normalise(sub({ x, z }, drum.at)), crownOf(to), from));

  ring(sheets, drum, {
    from: { y: foot, radius },
    to: { y: top, radius },
    stuff,
    colour,
    gaps,
  });

  if (gaps.length > 0) {
    // Over a door the wall carries on above its head.
    ring(sheets, drum, {
      from: { y: footOf(storey) + aboveDoor, radius },
      to: { y: top, radius },
      stuff,
      colour,
    });
  }

  ring(sheets, drum, {
    from: { y: top - band.deep, radius: radius + band.out - wall },
    to: { y: top, radius: radius + band.out - wall },
    stuff: "plain",
    colour: townColours.trim,
  });
  ring(sheets, drum, {
    from: { y: top, radius: radius + band.out - wall },
    to: { y: top, radius: radius - wall * 2 },
    stuff: "plain",
    colour: townColours.trim,
  });

  const inner = radius - wall * 2;
  const base = footOf(storey);

  ring(sheets, drum, {
    from: { y: base, radius: inner },
    to: { y: top, radius: inner },
    stuff: "plain",
    colour: townColours.plaster,
    inward: true,
    gaps,
  });
  ring(sheets, drum, {
    from: { y: aboveDoor, radius: inner },
    to: { y: top, radius: inner },
    stuff: "plain",
    colour: townColours.plaster,
    inward: true,
    isThere: () => gaps.length > 0,
  });
  cutTops(sheets, cutRound(drum, [radius, radius - wall, inner], gaps, aboveDoor), colour);

  if (storey > from) {
    ledge(sheets, storey, roundLedge(drum, inner), wellsOn(site.flights, storey));
  }

  if (storey === 0) {
    // It stands on a round stone foot, which goes on down to the seabed where there's no land under it.
    const base = {
      stuff: isAshore ? ("plain" as const) : ("stone" as const),
      colour: isAshore ? townColours.footing : townColours.quay,
    };
    const wide = radius + footing.out - wall;

    ring(sheets, drum, {
      from: { y: isAshore ? townSize.sunk : townSize.seabed, radius: wide },
      to: { y: isAshore ? footing.high : 0, radius: wide },
      ...base,
      gaps: isAshore ? gaps : [],
    });
    ring(sheets, drum, {
      from: { y: isAshore ? footing.high : 0, radius: wide },
      to: { y: isAshore ? footing.high : 0, radius: radius - 0.01 },
      ...base,
      stuff: "plain",
      gaps: isAshore ? gaps : [],
    });
  }

  for (const side of sides) {
    fitOnDrum(sheets, site, drum, block, side);
  }

  sheets.wall(null);
  sheets.under(footOf(storey + 1));

  if (above === null) {
    if (look.battlements) {
      raiseCrown(sheets, drum, look, top);
      plantRoof(sheets, plot, spotsOn(drum), top);
    } else {
      raiseCap(sheets, drum, look, top + 0.02, capOver(plot));
    }
  } else if (above.round && above !== look) {
    if (look.battlements) {
      raiseCrown(sheets, drum, look, top);
    } else {
      raiseSkirt(sheets, drum, drumOf(grid, town, plot, storey + 1).radius, look, top + 0.02);
    }
  }
};
