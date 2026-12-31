import {
  type Block,
  type HomePlan,
  isJoined,
  lookAt,
  meadowGrid,
  mostStoreys,
  outOf,
  type PlotId,
  plotUnder,
  sideEnds,
  sides,
} from "@punktown/crib/ground";

import { footOf } from "../../town/size";
import type { Opening } from "../../TownHouses/openHouses";
import { pickTarget } from "./pickTarget";
import { alongRay, downTo, type Ray, type Vec3 } from "./prism";

/** Where a line of sight goes out through the wall over a plot's side, seen from indoors, or `null` if it doesn't. */
const throughWall = (ray: Ray, { plot, storey }: Block, side: (typeof sides)[number]) => {
  const out = outOf(meadowGrid, plot, side);
  const [a, b] = sideEnds(meadowGrid, plot, side);
  const closing = ray.way.x * out.x + ray.way.z * out.z;
  const away = ((a.x - ray.from.x) * out.x + (a.z - ray.from.z) * out.z) / closing;

  if (closing <= 0 || away <= 0) {
    return null;
  }

  const at = alongRay(ray, away);
  const along = (at.x - a.x) * (b.x - a.x) + (at.z - a.z) * (b.z - a.z);
  const isOnIt = along >= 0 && along <= (b.x - a.x) ** 2 + (b.z - a.z) ** 2;

  return isOnIt && at.y >= footOf(storey) && at.y <= footOf(storey + 1) ? at : null;
};

/** How much nearer whatever's shut has to be to come before an open floor, which lies right on top of the storey under it. */
const hair = 1e-6;

/** Somewhere a line of sight comes to indoors, and the floor that's on. */
type Sight = { readonly block: Block; readonly at: Vec3 };

const storeysOf = Array.from({ length: mostStoreys }, (_, storey) => storey);

/**
 * Which floor of the houses the pointer is on, as they stand open: what's been
 * cut away isn't there to be pointed at, so a floor stays as it is while the
 * pointer goes about on it, and the wall behind it leads on up. A shut house is
 * pointed at from outside, at whichever storey of it that is.
 */
export const pointedFloor = (
  home: HomePlan,
  ray: Ray,
  openingAt: (plot: PlotId) => Opening | null,
): Block | null => {
  const { town } = home;
  const openedAt = (plot: PlotId) => openingAt(plot)?.floor ?? mostStoreys;
  const isOpen = ({ plot, storey }: Block) => storey >= openedAt(plot);
  const floors = storeysOf.flatMap((storey): Sight[] => {
    const at = downTo(ray, footOf(storey));
    const plot = at === null ? null : plotUnder(meadowGrid, town, at, storey);

    return at !== null && plot !== null && storey === openedAt(plot)
      ? [{ block: { plot, storey }, at }]
      : [];
  });
  const walls = meadowGrid.plots
    .filter(({ id }) => openingAt(id) !== null)
    .flatMap(({ id: plot, beside }) =>
      storeysOf
        .map((storey): Block => ({ plot, storey }))
        .filter((block) => isOpen(block) && lookAt(town, plot, block.storey) !== null)
        .flatMap((block) =>
          sides
            .filter((side) => !isJoined(town, plot, beside[side], block.storey))
            .flatMap((side): Sight[] => {
              const at = throughWall(ray, block, side);

              return at === null ? [] : [{ block, at }];
            }),
        ),
    );
  // Whatever's shut hides what's behind it, though there's nothing left of an open storey to hide anything.
  const shut = pickTarget(home, ray, (block) => !isOpen(block));
  const nearest = [...floors, ...walls]
    .map(({ block, at }) => ({ block, away: (at.y - ray.from.y) / ray.way.y }))
    .reduce<{ readonly block: Block | null; readonly away: number }>(
      (best, sight) => (sight.away < best.away + hair ? sight : best),
      shut === null
        ? { block: null, away: Infinity }
        : { block: shut.target.kind === "block" ? shut.target.block : null, away: shut.away },
    );

  return nearest.block;
};
