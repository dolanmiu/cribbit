import { memo, useMemo } from "react";

import type { QueuedTask } from "@cribbit/crib";
import type { StoredKeepsake } from "@cribbit/crib/firestore";

import { gardenFlowers } from "../garden/garden";
import { useWallClock } from "../useWallClock";
import { GardenBed } from "./GardenBed/GardenBed";
import { TaskFlower } from "./TaskFlower/TaskFlower";

type TaskGardenProps = {
  readonly tasks: readonly QueuedTask[];
  readonly keepsakes: readonly StoredKeepsake[];
  /** The task whose flower's card is open. */
  readonly chosen: string | null;
  /** Opens a flower's card, in Live; `null` where clicking one does nothing. */
  readonly onFlower: ((taskId: string) => void) | null;
};

/** How often the bed looks again for flowers past their week, which is all time changes here. */
const lookAgainMs = 60 * 60_000;

/**
 * Finished work, blooming in a raised bed beyond the work yard: a flower for
 * each task done this week (`gardenFlowers`), so a busy week shows as a fuller
 * bed, each linking back to whatever its agent left in the world.
 */
export const TaskGarden = memo(function TaskGarden({
  tasks,
  keepsakes,
  chosen,
  onFlower,
}: TaskGardenProps) {
  const nowMs = useWallClock(lookAgainMs);
  const flowers = useMemo(() => gardenFlowers(tasks, keepsakes, nowMs), [tasks, keepsakes, nowMs]);

  return (
    <group name="task garden">
      <GardenBed />
      {flowers.map((flower) => (
        <TaskFlower
          chosen={flower.taskId === chosen}
          flower={flower}
          key={flower.taskId}
          onFlower={onFlower}
        />
      ))}
    </group>
  );
});
