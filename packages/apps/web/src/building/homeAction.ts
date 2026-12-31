import {
  type Block,
  blockId,
  type BuildPlan,
  type HomePlan,
  isBuilt,
  isWalled,
  meadowGrid,
  mostStoreys,
  type PlotId,
  type Town,
  type WallId,
} from "@punktown/crib/ground";
import type { Paint, Shape, StoredBlock } from "@punktown/models";

/**
 * One stroke of building, as what was asked for rather than what should
 * change, so it can be asked again of a plan someone else has moved on.
 */
export type HomeAction =
  /** Makes land of sea. */
  | { readonly type: "raise"; readonly plots: readonly PlotId[] }
  | {
      readonly type: "build";
      readonly blocks: readonly Block[];
      readonly shape: Shape;
      readonly paint: Paint;
    }
  /** Lays a path: paving on land, and a pier or a bridge over the sea. */
  | { readonly type: "pave"; readonly plots: readonly PlotId[] }
  /** Repaints what's built, whatever shape it is. */
  | { readonly type: "paint"; readonly blocks: readonly Block[]; readonly paint: Paint }
  | {
      readonly type: "clear";
      readonly land: readonly PlotId[];
      readonly blocks: readonly Block[];
      readonly paths: readonly PlotId[];
      /** Walls drawn by hand, from before building was by the block. */
      readonly walls: readonly WallId[];
    };

type Records = Readonly<Record<string, unknown>>;

const adding = <Value>(
  record: Readonly<Record<string, Value>>,
  entries: readonly (readonly [string | number, Value])[],
): Readonly<Record<string, Value>> => {
  const fresh = entries.filter(([key, value]) => record[key] !== value);

  return fresh.length === 0 ? record : { ...record, ...Object.fromEntries(fresh) };
};

const without = <Kept extends Records>(record: Kept, keys: readonly (string | number)[]): Kept => {
  const gone = new Set(keys.map(String).filter((key) => Object.hasOwn(record, key)));

  return gone.size === 0
    ? record
    : (Object.fromEntries(Object.entries(record).filter(([key]) => !gone.has(key))) as Kept);
};

const isPlot = (plot: PlotId): boolean => meadowGrid.plots[plot] !== undefined;

/** Whether a block could go somewhere: on the meadow, no higher than houses go, and clear of any wall drawn by hand. */
export const isBuildable = ({ town, drawn }: HomePlan, { plot, storey }: Block): boolean => {
  return (
    isPlot(plot) &&
    storey >= 0 &&
    storey < mostStoreys &&
    !isBuilt(town, plot, storey) &&
    !isWalled(drawn, plot)
  );
};

/** Whether a path could be laid on a plot: anywhere nothing stands on the ground. */
export const canPave = ({ town, drawn }: HomePlan, plot: PlotId): boolean => {
  return isPlot(plot) && !isBuilt(town, plot, 0) && !isWalled(drawn, plot);
};

/** Takes down walls drawn by hand, with what's fitted in them and any joints left with no wall. */
const takeDown = (drawn: BuildPlan, gone: readonly WallId[]): BuildPlan => {
  const walls = without(drawn.walls, gone);

  if (walls === drawn.walls) {
    return drawn;
  }

  const joined = new Set(Object.values(walls).flatMap(({ from, to }) => [from, to]));

  return {
    ...drawn,
    walls,
    nodes: without(
      drawn.nodes,
      Object.keys(drawn.nodes).filter((node) => !joined.has(node)),
    ),
    openings: without(
      drawn.openings,
      Object.values(drawn.openings)
        .filter(({ wall }) => !Object.hasOwn(walls, wall))
        .map(({ id }) => id),
    ),
  };
};

const changeTown = (home: HomePlan, action: Exclude<HomeAction, { type: "clear" }>): Town => {
  const { town } = home;

  switch (action.type) {
    case "raise":
      return {
        ...town,
        land: adding(
          town.land,
          action.plots.filter(isPlot).map((plot) => [plot, true] as const),
        ),
      };
    case "build": {
      const look: StoredBlock = `${action.shape} ${action.paint}`;
      const blocks = action.blocks.filter((block) => isBuildable(home, block));

      return {
        ...town,
        blocks: adding(
          town.blocks,
          blocks.map(({ plot, storey }) => [blockId(plot, storey), look] as const),
        ),
        // A house built over a path takes its place; only an arch leaves one under it.
        paths: without(
          town.paths,
          blocks.filter(({ storey }) => storey === 0).map(({ plot }) => plot),
        ),
      };
    }
    case "pave":
      return {
        ...town,
        paths: adding(
          town.paths,
          action.plots.filter((plot) => canPave(home, plot)).map((plot) => [plot, true] as const),
        ),
      };
    case "paint":
      return {
        ...town,
        blocks: adding(
          town.blocks,
          action.blocks.flatMap(({ plot, storey }) => {
            const id = blockId(plot, storey);
            const [shape] = (town.blocks[id] ?? "").split(" ");

            return shape === ""
              ? []
              : [[id, `${shape as Shape} ${action.paint}` satisfies StoredBlock] as const];
          }),
        ),
      };
  }
};

/**
 * The plan once an action is carried out. What no longer fits (someone got to
 * the plot first, say) is left out and the rest still happens; an action that
 * changes nothing gives back the very same plan.
 */
export const actOnHome = (home: HomePlan, action: HomeAction): HomePlan => {
  const { town, drawn } = home;
  const next: HomePlan =
    action.type === "clear"
      ? {
          town: {
            land: without(town.land, action.land),
            blocks: without(
              town.blocks,
              action.blocks.map(({ plot, storey }) => blockId(plot, storey)),
            ),
            paths: without(town.paths, action.paths),
          },
          drawn: takeDown(drawn, action.walls),
        }
      : { town: changeTown(home, action), drawn };
  const isSame =
    next.drawn === drawn &&
    next.town.land === town.land &&
    next.town.blocks === town.blocks &&
    next.town.paths === town.paths;

  return isSame ? home : next;
};
