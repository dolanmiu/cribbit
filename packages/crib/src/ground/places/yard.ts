import type { PlacedFurniture } from "../furniture/footprint";
import { distance, type Vec2 } from "../geometry/vec2";
import { toScale } from "../scale";
import { chanceOf } from "../town/grid/random";
import type { Plot, PlotId } from "../town/grid/townGrid";
import type { HomePlan } from "../town/homePlan";
import { isBuilt, isDry } from "../town/town";
import { elbowRoom, type Standing } from "./elbowRoom";
import { type BreakKind, type NeedSpot, needSpotAt } from "./needSpots";
import { openPlots } from "./openPlots";
import { type Station, stationAt, type StationKind, stationKinds } from "./stations";
import { deskReach, deskSize, outTrayAt, taskBoardAt, type YardFitting } from "./workYard";

/** Where a critter works: at a desk, if there was dry ground for one, or else treading water. */
export type DeskPlace = {
  /** Where the critter itself is, facing its desk along +z. */
  readonly spot: Vec2;
  readonly standing: boolean;
};

/** A tree that has come up by itself on a bit of land nobody's using. */
export type MeadowTree = { readonly at: Vec2; readonly scale: number; readonly shade: number };

/**
 * Where the household's own things are, and the critters among them. Nobody
 * places any of it: each finds itself a plot on whatever land there is, and
 * moves along when something's built where it stood. What there's no room for
 * isn't out yet (`null`, or left out).
 */
export type Yard = {
  /** A place for each critter of the household to work, in the crib's order. */
  readonly desks: readonly DeskPlace[];
  readonly taskBoard: YardFitting | null;
  readonly outTray: YardFitting | null;
  /** The middle of the bed finished work blooms in. */
  readonly garden: Vec2 | null;
  readonly stations: Partial<Readonly<Record<StationKind, Station>>>;
  readonly breaks: Partial<Readonly<Record<BreakKind, NeedSpot>>>;
  readonly trees: readonly MeadowTree[];
  /** Where critters waiting on someone gather, the first in line first; in the water if need be. */
  readonly meeting: readonly Vec2[];
  /** Where critters with nothing to do sit about; in the water if need be. */
  readonly resting: readonly Vec2[];
  /** Water near home to swim and wash in, the nearest first; none where it's all built over. */
  readonly swimming: readonly Vec2[];
};

/** Things gather towards the middle of the meadow's front, in view of the camera's first look. */
const heart: Vec2 = { x: 1, z: 1.5 };

/** Critters waiting on someone stand towards the front, nearest the viewer. */
const front: Vec2 = { x: 3, z: 3.6 };

/** How much of the lawn the household's things may take, so there's always some to walk on. */
const shareTaken = 0.6;

/** How often a bit of land nobody's using has a tree on it. */
const treesOn = 0.24;

const breakKinds: readonly BreakKind[] = ["hunger", "energy", "comfort", "social", "fun"];

/** The household's things after its desks, in the order they come ashore. */
const comingAshore = [
  "task board",
  "out tray",
  "garden",
  "letterbox",
  "hunger",
  "energy",
  "comfort",
  "social",
  "fun",
  "bookshelf",
  "filing-cabinet",
  "workbench",
] as const;

/** What a house next door counts for against a place for the garden: only somewhere with no choice gets one there. */
const byHouse = 5;

/** How far apart critters standing about are happy to be from the middle of a tree. */
const trunk = 0.3;

const onlySpots = (...stands: readonly Vec2[]): Standing => ({ blocks: null, stands });

const asStanding = (fitting: YardFitting): Standing => ({
  blocks: { at: fitting.at, ...fitting.size },
  stands: [fitting.stand],
});

/** Each of the household's things as it would stand on the plot about `middle`, for finding it room. */
const standings: Readonly<Record<string, (middle: Vec2) => Standing>> = {
  desk: ({ x, z }) => ({
    blocks: { at: { x, z: z + deskReach / 2 }, ...toScale(deskSize) },
    stands: [{ x, z: z - deskReach / 2 }],
  }),
  tree: (at) => ({ blocks: { at, width: trunk, depth: trunk }, stands: [] }),
  garden: (at) => onlySpots(at),
  "task board": (middle) => asStanding(taskBoardAt(middle)),
  "out tray": (middle) => asStanding(outTrayAt(middle)),
  ...Object.fromEntries(
    stationKinds.map((kind) => [kind, (middle: Vec2) => asStanding(stationAt(kind, middle))]),
  ),
  ...Object.fromEntries(
    breakKinds.map((need) => [
      need,
      (middle: Vec2): Standing => {
        const { blocks, seats } = needSpotAt(need, middle);

        return { blocks, stands: seats.map(({ at }) => at) };
      },
    ]),
  ),
};

const byDistance = (from: Vec2) => (a: Plot, b: Plot) =>
  distance(a.middle, from) - distance(b.middle, from);

/**
 * Lays the household's things out on the land there is. It's worked out from
 * what's built and nothing else, so every computer running the crib puts each
 * in the same place without anyone writing it down. Each has its own liking
 * for every plot, so losing one to a new house moves the thing on it and
 * leaves the rest where they were.
 */
export const yardOf = (
  home: HomePlan,
  furniture: readonly PlacedFurniture[],
  household: number,
): Yard => {
  const open = openPlots(home, furniture);
  const { lawn, rooms, ways, sea } = open;
  const inland = ({ beside }: Plot) => beside.filter((next) => isDry(home.town, next)).length;
  const free = new Set(lawn);
  const taken = new Set<PlotId>();
  const elbow = elbowRoom(open);
  const crowded = ({ beside }: Plot) =>
    beside.filter((next) => next !== null && taken.has(next)).length;
  /** How badly the garden's bed, which is wider than a plot, would come up against the houses next door. */
  const hemmedIn = ({ beside }: Plot) =>
    beside.filter((next) => isBuilt(home.town, next, 0)).length * byHouse;
  let room = Math.max(1, Math.floor(lawn.length * shareTaken));

  /** The plot a thing likes best, out of those it could go on at all. */
  const claimFrom = (
    plots: Iterable<Plot>,
    thing: string,
    cost: (plot: Plot) => number,
  ): Plot | null => {
    const liked = [...plots]
      .map((plot) => ({
        plot,
        disliked:
          distance(plot.middle, heart) * 0.45 +
          chanceOf(`${thing} on ${plot.id}`) * 2.2 -
          inland(plot) * 0.8,
      }))
      .sort((a, b) => a.disliked - b.disliked);
    let best: Plot | null = null;
    let least = Infinity;

    // The cost takes working out, so it's only asked of plots that could still come out best.
    for (const { plot, disliked } of liked) {
      if (disliked >= least) {
        break;
      }

      const total = disliked + cost(plot);

      if (total < least) {
        [best, least] = [plot, total];
      }
    }

    return best;
  };
  const claim = (thing: string, which = ""): Vec2 | null => {
    const standing = standings[thing];
    const plot =
      room > 0
        ? claimFrom(
            free,
            `${thing}${which}`,
            (each) =>
              elbow.cost(each.id, standing(each.middle)) +
              (thing === "garden" ? hemmedIn(each) : 0),
          )
        : null;

    if (plot === null) {
      return null;
    }

    room -= 1;
    free.delete(plot);
    taken.add(plot.id);
    elbow.fill(plot.id, standing(plot.middle));

    return plot.middle;
  };

  const indoors = new Set(rooms);
  const deskAt = ({ x, z }: Vec2): DeskPlace => ({
    spot: { x, z: z - deskReach / 2 },
    standing: true,
  });
  const desks = Array.from({ length: household }, (_, slot): DeskPlace | null => {
    const outside = claim("desk", ` ${slot}`);

    if (outside !== null) {
      return deskAt(outside);
    }

    const inside = claimFrom(indoors, `desk ${slot}`, () => 0);

    if (inside === null) {
      return null;
    }

    indoors.delete(inside);

    return deskAt(inside.middle);
  });
  const at = new Map(comingAshore.map((thing) => [thing as string, claim(thing)]));
  const placed = <Made>(thing: string, make: (middle: Vec2) => Made): Made | null => {
    const middle = at.get(thing) ?? null;

    return middle === null ? null : make(middle);
  };
  const only = <Name extends string, Made>(made: readonly (readonly [Name, Made | null])[]) =>
    Object.fromEntries(made.filter(([, thing]) => thing !== null)) as Partial<Record<Name, Made>>;

  const wooded = [...free].filter((plot) => {
    const isWooded =
      inland(plot) >= 3 &&
      crowded(plot) === 0 &&
      chanceOf(`tree on ${plot.id}`) < treesOn &&
      elbow.cost(plot.id, standings.tree(plot.middle)) === 0;

    if (isWooded) {
      elbow.fill(plot.id, standings.tree(plot.middle));
    }

    return isWooded;
  });
  const dry = [...[...free].filter((plot) => !wooded.includes(plot)), ...ways].filter(
    ({ middle }) => elbow.isClear(middle),
  );
  const waiting = [...dry].sort(byDistance(front)).slice(0, Math.ceil(dry.length / 3));
  const idle = dry.filter((plot) => !waiting.includes(plot));

  // Afloat, they keep by whatever land there is, or bob about in the middle with none.
  const land = [...lawn, ...ways, ...rooms];
  const shore =
    land.length === 0
      ? front
      : land.reduce(
          (sum, { middle }) => ({
            x: sum.x + middle.x / land.length,
            z: sum.z + middle.z / land.length,
          }),
          { x: 0, z: 0 },
        );
  const water = [...sea].sort(byDistance(shore)).map(({ middle }) => middle);
  const places = (ashore: readonly Plot[]): readonly Vec2[] =>
    ashore.length > 0
      ? ashore.map(({ middle }) => middle)
      : water.length > 0
        ? water.slice(household, household + 12)
        : [shore];
  let afloat = 0;

  return {
    desks: desks.map((desk) => {
      if (desk !== null) {
        return desk;
      }

      afloat += 1;

      return { spot: water[(afloat - 1) % water.length] ?? shore, standing: false };
    }),
    taskBoard: placed("task board", taskBoardAt),
    outTray: placed("out tray", outTrayAt),
    garden: placed("garden", (middle) => middle),
    stations: only(
      stationKinds.map((kind) => [kind, placed(kind, (middle) => stationAt(kind, middle))]),
    ),
    breaks: only(
      breakKinds.map((need) => [need, placed(need, (middle) => needSpotAt(need, middle))]),
    ),
    trees: wooded.map(({ id, middle }) => ({
      at: middle,
      scale: 0.7 + chanceOf(`tall ${id}`) * 0.4,
      shade: chanceOf(`shade ${id}`),
    })),
    meeting: places(waiting),
    resting: places(idle.length > 0 ? idle : waiting),
    swimming: water.slice(0, 8),
  };
};

/** Where the critter in `slot` works; one the yard was laid out without waits by the first. */
export const deskIn = ({ desks, meeting }: Yard, slot: number): DeskPlace => {
  return desks[slot] ?? { spot: meeting[0], standing: false };
};
