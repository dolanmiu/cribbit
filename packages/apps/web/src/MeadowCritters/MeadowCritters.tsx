import { memo, useMemo } from "react";

import type { QueuedTask, StoredCritter } from "@cribbit/crib";

import type { Vec2 } from "../building/geometry/vec2";
import { navBlockers } from "../building/navigation/navBlockers";
import type { BuildPlan } from "../building/plan/buildPlan";
import { critterPlaces } from "../critters/places/critterPlaces";
import { groundBlockers } from "../critters/walking/meadowGrounds";
import { Desk } from "./Desk/Desk";
import { OutTray } from "./OutTray/OutTray";
import { TaskBoard } from "./TaskBoard/TaskBoard";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import { useTrips } from "./useTrips";
import { useWallClock } from "./useWallClock";
import { WalkingCritter } from "./WalkingCritter/WalkingCritter";

type MeadowCrittersProps = {
  readonly critters: readonly StoredCritter[];
  /** The crib's task queue, which fills the board, the desks and the out-tray. */
  readonly tasks: readonly QueuedTask[];
  /** The walls they walk around, as well as the cottage and the work yard. */
  readonly plan: BuildPlan;
};

/** How often resting critters are looked at again, to see if it's time they wandered. */
const wanderCheckMs = 1000;

/**
 * The household out in the meadow, each critter with a desk in the work yard,
 * beside the board of waiting tasks and the out-tray of finished ones. Where a
 * critter goes follows from its status and the real clock (`critterPlaces`):
 * it walks to its desk while its agent works, comes to you when it needs you,
 * and wanders the garden once it's done. When a task begins or ends it calls
 * at the board or the tray on the way (`useTrips`). So every player sees the
 * same meadow, and nothing is written as a critter walks.
 */
export const MeadowCritters = memo(function MeadowCritters({
  critters,
  tasks,
  plan,
}: MeadowCrittersProps) {
  const household = critters.length;
  const blockers = useMemo(
    () => [...navBlockers(plan), ...groundBlockers(household)],
    [plan, household],
  );
  const still = usePrefersReducedMotion();
  const nowMs = useWallClock(still ? null : wanderCheckMs);
  const places = critterPlaces(critters, still ? 0 : nowMs);
  const trips = useTrips(tasks);
  const whereabouts = useMemo(() => new Map<string, Vec2>(), []);
  const count = (keep: (task: QueuedTask) => boolean): number => tasks.filter(keep).length;

  return (
    <group name="critters">
      <TaskBoard cards={count(({ state }) => state === "queued")} />
      <OutTray finished={count(({ state }) => state === "done" || state === "failed")} />
      {critters.map((critter, slot) => (
        <Desk
          key={`desk ${slot}`}
          slot={slot}
          waiting={count(({ critterId, state }) => critterId === critter.id && state === "queued")}
        />
      ))}
      {critters.map((critter, slot) => (
        <WalkingCritter
          blockers={blockers}
          key={critter.id}
          placed={places[slot]}
          slot={slot}
          species={critter.species}
          still={still}
          trip={trips.get(critter.id) ?? null}
          whereabouts={whereabouts}
        />
      ))}
    </group>
  );
});
