import {
  type Block,
  blockId,
  chanceOf,
  doorwaysOf,
  type Flight,
  heightOf,
  isBuilt,
  isDry,
  isLand,
  isPaved,
  mostStoreys,
  type PlotId,
  type Side,
  sides,
  type Town,
  type TownGrid,
} from "@punktown/crib/ground";

import { buildingsOf } from "./buildings";
import { raiseFlights } from "./floors/raiseFlight";
import { raiseFloor } from "./floors/raiseFloor";
import { raiseLand } from "./land/raiseLand";
import { isPier, raisePiers } from "./land/raisePiers";
import { runsRound, sideKey } from "./outline";
import { raiseFlatTop } from "./roofs/battlements";
import { chimneyPlot, isVent, raiseChimney, smokeFrom } from "./roofs/chimneys";
import { dormerOver, isBay } from "./roofs/dormers";
import { mastOver, raiseMast, wheelOn, type WindWheel } from "./roofs/masts";
import { raiseRoof } from "./roofs/raiseRoof";
import { type RoofPatch, roofPatches, shapeRoof } from "./roofs/roofLattice";
import { raiseDrum } from "./rounds/raiseDrum";
import { type FinishedSheets, type Sheets, startSheets, type Vec3 } from "./sheet/sheet";
import { footOf } from "./size";
import { type Bunting, buntingIn, hangBunting } from "./trimmings/bunting";
import { plantTrimming, type Trimming, trimmingsIn } from "./trimmings/greenery";
import { raiseArches } from "./walls/arches";
import { doorSides, fittingsIn } from "./walls/facades";
import { holesOver, raiseWalls, type Site } from "./walls/raiseWalls";
import { timberedBlocks } from "./walls/timbered";
import { isSquare, wallLines } from "./walls/wallLines";
import { standingAt, wallRun } from "./walls/wallRun";

/**
 * Part of the town that's drawn, and opened up to look in, as one: the land,
 * its piers, a house on the ground with everything built over it, whatever
 * it's painted, some blocks held up in the air by themselves, or the trimmings
 * hung and planted round them.
 */
export type Building = {
  readonly id: string;
  /** The buildings it opens up along with, which is itself alone unless it hangs on others. */
  readonly opensWith: readonly string[];
  /** Everything its look depends on, so one nothing has changed about isn't raised again. */
  readonly key: string;
  readonly raise: () => FinishedSheets;
  /** The tops of its chimneys that have a fire lit under them. */
  readonly smoking: readonly Vec3[];
  /** The wind wheels turning over it. */
  readonly turning: readonly WindWheel[];
};

/** How many chimneys have a fire lit under them. */
const fireLit = 0.6;

/** What a trimming on the ground counts as standing on. */
const noBlock: Block = { plot: -1, storey: 0 };

/** Works something out the first time each key is asked for, and remembers it. */
const remembered = <Key, Value>(work: (key: Key) => Value): ((key: Key) => Value) => {
  const known = new Map<Key, Value>();

  return (key) => {
    const value = known.has(key) ? (known.get(key) as Value) : work(key);

    known.set(key, value);

    return value;
  };
};

/** Every plot within reach of `plots`, theirs and any that touch them, whose blocks decide how theirs look. */
const roundAbout = (grid: TownGrid, plots: readonly PlotId[]): PlotId[] => {
  const corners = new Set(plots.flatMap((plot) => grid.plots[plot].corners));

  return grid.plots
    .filter((plot) => plot.corners.some((corner) => corners.has(corner)))
    .map(({ id }) => id);
};

const columnOf = (town: Town, plot: PlotId): string => {
  const ground = `${isLand(town, plot) ? "" : "≈"}${isPaved(town, plot) ? "~" : ""}`;
  const storeys = Array.from(
    { length: heightOf(town, plot) },
    (_, storey) => town.blocks[blockId(plot, storey)] ?? "",
  );

  return `${ground}${storeys.join()}`;
};

/** Where a flight of stairs goes, to tell when it has moved. */
const placeOfFlight = ({ storey, foot, along }: Flight): string =>
  `/${[storey, foot.x, foot.z, along.x, along.z].map((part) => part.toFixed(2)).join()}`;

/** Raises something on sheets of its own. */
const raised = (raise: (sheets: Sheets) => void): FinishedSheets => {
  const sheets = startSheets();

  raise(sheets);

  return sheets.finish();
};

/** The gardens and lamps, all together. */
const planted = (trimmings: readonly Trimming[]): Building => ({
  id: "trimmings",
  opensWith: [],
  smoking: [],
  turning: [],
  key: trimmings.map(({ kind, at }) => `${kind} ${at.x.toFixed(2)} ${at.z.toFixed(2)}`).join(";"),
  raise: () =>
    raised((sheets) => {
      for (const trimming of trimmings) {
        sheets.on(noBlock, trimming.at, 0);
        plantTrimming(sheets, trimming);
      }
    }),
});

/**
 * Turns the blocks people asked for into buildings. Nothing here is stored or
 * chosen: the same town always comes out the same, on every screen, so what a
 * block turns into is only ever a matter of what's round it. `flights` is the
 * stairs critters use in it.
 */
export const planTown = (
  grid: TownGrid,
  town: Town,
  flights: readonly Flight[] = [],
): Building[] => {
  const doors = doorSides(grid, doorwaysOf(grid, town));
  const runs = remembered((storey: number) => {
    const isIn = (plot: PlotId) => isSquare(town, plot, storey);

    return runsRound(grid, grid.plots.map(({ id }) => id).filter(isIn), isIn);
  });
  const patches = roofPatches(grid, town);
  const shaped = remembered((patch: RoofPatch) => shapeRoof(grid, town, patch));
  const patchOver = ({ plot, storey }: Block) =>
    patches.find((patch) => patch.storey === storey && patch.plots.includes(plot));
  const timbered = timberedBlocks(grid, town);
  const isTimbered = ({ plot, storey }: Block) => timbered.has(blockId(plot, storey));
  /** Whether a dormer hangs down over a wall, with a window that does for both. */
  const hasBay = (storey: number, plot: PlotId, side: Side) => {
    const patch = patchOver({ plot, storey });
    const roof = patch === undefined ? undefined : shaped(patch).get(plot);

    return (
      patch !== undefined && roof !== undefined && isBay(dormerOver(grid, patch, roof, plot, side))
    );
  };
  // Only for sides with a wall on them: there's no next wall to find from the middle of a big room.
  const wallRuns = remembered((key: `${PlotId}/${Side}/${number}`) => {
    const [plot, side, from] = key.split("/").map(Number) as [PlotId, Side, number];
    const standing = standingAt(grid, town, plot, side, from);
    const holes = Array.from({ length: standing.to - from }, (_, index) =>
      holesOver(site, { plot, storey: from + index }, side),
    );

    return wallRun(grid, town, { plot, side }, standing, holes.flat());
  });
  const site: Site = {
    grid,
    town,
    lines: remembered((storey: number) => wallLines(grid, town, storey)),
    fittings: (storey: number, plot: PlotId, side: Side) =>
      hasBay(storey, plot, side)
        ? []
        : fittingsIn(grid, town, doors, storey, { plot, side }).map((fitting) =>
            isTimbered({ plot, storey }) ? { ...fitting, shuttered: false } : fitting,
          ),
    run: (storey, plot, side) => runs(storey).get(sideKey({ plot, side })) ?? 0,
    flights,
    isTimbered,
    wallRun: (storey, plot, side) =>
      wallRuns(`${plot}/${side}/${standingAt(grid, town, plot, side, storey).from}`),
  };

  const raiseBlock = (sheets: Sheets, block: Block) => {
    const { plot, storey } = block;

    sheets.on(block, grid.plots[plot].middle, footOf(storey));

    if (storey > 0) {
      sheets.under(footOf(storey));
    }

    raiseFloor(sheets, site, block);
    raiseFlights(sheets, site, block);
    raiseDrum(sheets, site, block);
    raiseArches(sheets, site, block);
    raiseWalls(sheets, site, block);
    sheets.under(footOf(storey + 1));
    raiseFlatTop(sheets, site, block);

    const patch = patchOver(block);
    const mast = mastOver(grid, town, block, patch);

    if (mast !== null) {
      raiseMast(sheets, mast);
    }

    if (patch === undefined) {
      return;
    }

    const roof = shaped(patch);
    const own = roof.get(plot);

    raiseRoof(sheets, site, patch, roof, plot);

    if (own !== undefined && chimneyPlot(patch) === plot) {
      raiseChimney(sheets, grid, patch, own, plot);
    }
  };

  const ground = (id: string, isThere: (plot: PlotId) => boolean, raise: typeof raiseLand) => {
    const plots = grid.plots.filter((plot) => isThere(plot.id));

    return {
      id,
      opensWith: [],
      smoking: [],
      turning: [],
      key: plots
        .map(({ id: plot, beside }) => {
          const about = [plot, ...beside].map(
            (at) => (isLand(town, at) ? 2 : 0) + (isDry(town, at) ? 1 : 0),
          );

          return `${plot}${isBuilt(town, plot, 0) ? "^" : ""}${isPaved(town, plot) ? "~" : ""}${about.join("")}`;
        })
        .join(";"),
      raise: () => raised((sheets) => raise(sheets, grid, town)),
    };
  };
  const buildings = buildingsOf(grid, town);
  const buildingOf = (plot: PlotId) =>
    buildings.find(({ plots }) => plots.includes(plot))?.id ?? "";

  return [
    ground("land", (plot) => isLand(town, plot), raiseLand),
    ground("piers", (plot) => isPier(town, plot), raisePiers),
    ...buildings.map(({ id, plots }): Building => ({
      id,
      opensWith: [id],
      smoking: patches.flatMap((patch) => {
        const plot = chimneyPlot(patch);
        const roof = plot === null ? undefined : shaped(patch).get(plot);

        return plot === null ||
          roof === undefined ||
          !plots.includes(plot) ||
          isVent(patch) ||
          chanceOf(`fire ${plot}`) > fireLit
          ? []
          : [smokeFrom(grid, patch, roof, plot)];
      }),
      turning: plots.flatMap((plot) => {
        const top = { plot, storey: heightOf(town, plot) - 1 };
        const mast = mastOver(grid, town, top, patchOver(top));
        const wheel = mast === null ? null : wheelOn(mast);

        return wheel === null ? [] : [wheel];
      }),
      key: roundAbout(grid, plots)
        .map((plot) => {
          const doorsHere = sides.filter((side) => doors.has(`${plot}/${side}`)).join("");

          const framed = Array.from({ length: mostStoreys }, (_, storey) =>
            isTimbered({ plot, storey }) ? storey : "",
          ).join("");

          const stairs = flights.filter((flight) => flight.plot === plot).map(placeOfFlight);

          return `${plot}=${columnOf(town, plot)}${doorsHere}#${framed}${stairs.join("")}`;
        })
        .join(";"),
      raise: () =>
        raised((sheets) => {
          for (const plot of plots) {
            for (let storey = 0; storey < mostStoreys; storey += 1) {
              if (isBuilt(town, plot, storey)) {
                raiseBlock(sheets, { plot, storey });
              }
            }
          }
        }),
    })),
    ...buntingIn(grid, town).map((bunting: Bunting): Building => ({
      id: `bunting ${bunting.over}`,
      opensWith: bunting.between.map(buildingOf),
      smoking: [],
      turning: [],
      key: `${bunting.side} ${bunting.storey}`,
      raise: () => raised((sheets) => hangBunting(sheets, grid, bunting)),
    })),
    planted(trimmingsIn(grid, town, doors)),
  ];
};
