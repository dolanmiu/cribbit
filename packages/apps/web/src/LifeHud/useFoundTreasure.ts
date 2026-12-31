import { useEffect, useRef, useState } from "react";

import { furnitureSpecs, newlyFound, type Tallies } from "@punktown/crib";
import type { TreasureKind } from "@punktown/models";

import type { CribSnapshot } from "../crib/cribSnapshot";

/** How long the tray says what just turned up. */
const sayForMs = 12_000;

/** "a watering can", "a watering can and a spyglass": each treasure with its article. */
const listed = (found: readonly TreasureKind[]): string => {
  const each = found.map((kind) => `a ${furnitureSpecs[kind].name.toLowerCase()}`);

  return each.length === 1 ? each[0] : `${each.slice(0, -1).join(", ")} and ${each.at(-1)}`;
};

/** Whose work turned treasures up: the critter of the task counted last, or the crib's. */
const finderOf = (crib: Pick<CribSnapshot, "tallies" | "tasks" | "critters">): string => {
  const task = crib.tasks.find(({ id }) => id === crib.tallies.last?.taskId);
  const critter = crib.critters.find(({ id }) => id === task?.critterId);

  return critter?.name ?? "The crib";
};

/**
 * What the tray says as a treasure turns up while the meadow is open: who
 * found what, and where to put it out, for a little while. Treasures found
 * before the meadow opened, or in another crib, say nothing; the Treasures
 * aisle shows them.
 */
export const useFoundTreasure = (
  crib: Pick<CribSnapshot, "cribId" | "tallies" | "tasks" | "critters">,
): string | null => {
  const [said, setSaid] = useState<string | null>(null);
  const heard = useRef<{ readonly cribId: string; readonly tallies: Tallies }>(crib);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const before = heard.current;

    heard.current = { cribId: crib.cribId, tallies: crib.tallies };

    const found = before.cribId === crib.cribId ? newlyFound(before.tallies, crib.tallies) : [];

    if (found.length > 0) {
      setSaid(`${finderOf(crib)} found ${listed(found)}! Put it out from Buy, under Treasures.`);

      if (timer.current !== null) {
        clearTimeout(timer.current);
      }

      timer.current = setTimeout(() => setSaid(null), sayForMs);
    }
  }, [crib]);

  useEffect(
    () => () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  return said;
};
