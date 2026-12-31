import { meadowGrid, type PlotId, type Town } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";
import type { StoredBlock } from "@punktown/models";

import { type Building, planTown } from "./raiseTown";
import type { FinishedSheets, SheetArrays, Stuff } from "./sheet/sheet";

/** The plot the houses here stand on. */
export const [first] = nearPlots;

export const planOf = (town: Town) => planTown(meadowGrid, town);

export const byId = (town: Town, id: string): Building => {
  const building = planOf(town).find((each) => each.id === id);

  if (building === undefined) {
    throw new Error(`No ${id}`);
  }

  return building;
};

export const houseOf = (town: Town): Building =>
  planOf(town).find(({ id }) => id.startsWith("house ")) ?? byId(town, "house");

/** How high each corner of one stuff is. */
export const heights = ({ arrays }: FinishedSheets, stuff: Stuff): number[] =>
  Array.from(arrays[stuff].positions).filter((_, index) => index % 3 === 1);

export const countOf = ({ arrays }: FinishedSheets, stuff: Stuff): number =>
  arrays[stuff].indices.length / 3;

export const highest = (sheets: FinishedSheets, stuff: Stuff) =>
  Math.max(...heights(sheets, stuff));
export const lowest = (sheets: FinishedSheets, stuff: Stuff) => Math.min(...heights(sheets, stuff));

/** Where each corner of one stuff is, and which of its house's walls it's part of. */
export const cornersOf = ({ positions, cuts }: SheetArrays) =>
  Array.from({ length: positions.length / 3 }, (_, at) => ({
    x: positions[at * 3],
    y: positions[at * 3 + 1],
    z: positions[at * 3 + 2],
    storey: cuts[at * 3 + 1],
    wall: cuts[at * 3 + 2],
  }));

/** A house as it's raised, `blocks` high on the first plot. */
export const raisedOf = (...blocks: readonly StoredBlock[]) =>
  houseOf(townWith({ [first]: blocks })).raise();

/** The first plot and those next door to it on the shared side, in a row. */
export const rowOf = (count: number): PlotId[] =>
  Array.from({ length: count - 1 }).reduce<PlotId[]>(
    (row) => {
      const [last, before] = [row[row.length - 1], row[row.length - 2]];
      const { beside } = meadowGrid.plots[last];
      const back = beside.indexOf(before ?? -1);

      return [...row, beside[back === -1 ? 0 : (back + 2) % 4] as PlotId];
    },
    [first],
  );
