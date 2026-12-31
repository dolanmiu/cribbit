import { memo, useMemo } from "react";

import type { QueuedTask } from "@punktown/crib";
import type { StoredKeepsake } from "@punktown/crib/firestore";
import type { Vec2 } from "@punktown/crib/ground";

import { gardenFlowers } from "../garden/garden";
import { useWallClock } from "../useWallClock";
import { GardenBed } from "./GardenBed/GardenBed";
import { TaskFlower } from "./TaskFlower/TaskFlower";

type TaskGardenProps = {
  /** The middle of its bed, or `null` while there's no land for one. */
  readonly at: Vec2 | null;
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
 * Finished work, blooming in a raised bed: a flower for
 * each task done this week (`gardenFlowers`), so a busy week shows as a fuller
 * bed, each linking back to whatever its agent left in the world.
 */
export const TaskGarden = memo(({ at, tasks, keepsakes, chosen, onFlower }: TaskGardenProps) => {
  const nowMs = useWallClock(lookAgainMs);
  const flowers = useMemo(() => gardenFlowers(tasks, keepsakes, nowMs), [tasks, keepsakes, nowMs]);

  if (at === null) {
    return null;
  }

  return (
    <group name="task garden" position={[at.x, 0, at.z]}>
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
