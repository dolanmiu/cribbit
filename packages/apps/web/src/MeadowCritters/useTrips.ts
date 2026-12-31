import { useState } from "react";

import type { QueuedTask } from "@punktown/crib";

import { stopsAfter, type Trip } from "../critters/trips/trips";

type Seen = {
  readonly tasks: readonly QueuedTask[];
  readonly trips: ReadonlyMap<string, Trip>;
  readonly nextId: number;
};

/**
 * Each critter's latest trip, worked out from how the task queue moves on
 * between renders. A task ending or beginning is a moment rather than a
 * state, so it is seen by comparing the queue with how it last stood, which
 * React keeps in state; nothing about a trip is stored. A trip is replaced
 * only by a newer one, so a critter that hasn't finished one when the next
 * comes adds the new stops to what it still has to do.
 */
export const useTrips = (tasks: readonly QueuedTask[]): ReadonlyMap<string, Trip> => {
  const [seen, setSeen] = useState<Seen>({
    tasks,
    trips: new Map(),
    nextId: 1,
  });

  if (seen.tasks !== tasks) {
    const stops = [...stopsAfter(seen.tasks, tasks)];
    const trips = new Map(seen.trips);

    for (const [index, [critterId, critterStops]] of stops.entries()) {
      trips.set(critterId, { id: seen.nextId + index, stops: critterStops });
    }

    setSeen({
      tasks,
      trips: stops.length === 0 ? seen.trips : trips,
      nextId: seen.nextId + stops.length,
    });
  }

  return seen.trips;
};
