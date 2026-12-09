import type { StoredRunner } from "../runningCrib";

/** A critter as the sharing-out sees it: who it is, where it can run, and which runner holds it. */
export type HeldCritter = {
  readonly id: string;
  readonly home: string | null;
  readonly runner: string | null;
  /**
   * Whether its agent is in the middle of a task where its runner is. The
   * agent can't follow it to another computer, so moving it would cut the
   * task short.
   */
  readonly busy: boolean;
};

/**
 * Runners in the order they arrived, the oldest first. Everyone sorts the same
 * way, so everyone agrees whose turn comes first when shares are even.
 */
export const byArrival = (a: StoredRunner, b: StoredRunner): number => {
  return a.startedAtMs - b.startedAtMs || a.id.localeCompare(b.id);
};

/**
 * How many critters each runner should run, by runner id: one at a time to
 * whichever would be least loaded for its capacity afterwards, never past what
 * it offered.
 */
const shareOut = (count: number, runners: readonly StoredRunner[]): Record<string, number> => {
  const shares: Record<string, number> = Object.fromEntries(runners.map(({ id }) => [id, 0]));
  const loadAfter = (runner: StoredRunner): number => (shares[runner.id] + 1) / runner.capacity;

  for (let given = 0; given < count; given += 1) {
    const next = runners
      .filter((runner) => shares[runner.id] < runner.capacity)
      .reduce<StoredRunner | null>(
        (best, runner) => (best === null || loadAfter(runner) < loadAfter(best) ? runner : best),
        null,
      );

    if (next === null) {
      break;
    }

    shares[next.id] += 1;
  }

  return shares;
};

/** Shares critters that can all run on any of `liveRunners` out between them. */
const assignWithin = (
  critters: readonly HeldCritter[],
  liveRunners: readonly StoredRunner[],
): ReadonlyMap<string, string> => {
  const runners = [...liveRunners].sort(byArrival);
  // What each runner has left of its share. A runner that is not live has no
  // share, so its critters find no room with it.
  const room = shareOut(critters.length, runners);
  const hasRoom = (runnerId: string | null): runnerId is string =>
    runnerId !== null && room[runnerId] > 0;
  const assignment = new Map<string, string>();
  const give = (critterId: string, runnerId: string): void => {
    assignment.set(critterId, runnerId);
    room[runnerId] -= 1;
  };
  const inOrder = [...critters].sort((a, b) => a.id.localeCompare(b.id));
  const isRunning = (runnerId: string | null): runnerId is string =>
    runners.some(({ id }) => id === runnerId);

  // A busy critter stays with a runner still running it, even past that
  // runner's share, and counts against it; the rest settle around it.
  for (const critter of inOrder) {
    if (critter.busy && isRunning(critter.runner)) {
      give(critter.id, critter.runner);
    }
  }

  for (const critter of inOrder.filter(({ id }) => !assignment.has(id))) {
    if (hasRoom(critter.runner)) {
      give(critter.id, critter.runner);
    }
  }

  for (const critter of inOrder.filter(({ id }) => !assignment.has(id))) {
    const roomiest = runners.reduce<StoredRunner | null>(
      (best, runner) => (best === null || room[runner.id] > room[best.id] ? runner : best),
      null,
    );

    if (roomiest !== null && hasRoom(roomiest.id)) {
      give(critter.id, roomiest.id);
    }
  }

  return assignment;
};

/**
 * Which live runner should run each critter.
 *
 * It is a pure function of the crib, so every runner works it out alike and
 * acts only on its own part, with nobody coordinating. A critter only goes to
 * a runner with its home, so each home's critters are shared out between that
 * home's runners alone. Critters stay where they are while their runner is
 * within its share, so a runner arriving or leaving moves as few as it must,
 * and a busy critter stays put until its task ends, whatever the shares say.
 * A critter missing from the result waits until a runner with its home has
 * room for it.
 */
export const assignCritters = (
  critters: readonly HeldCritter[],
  liveRunners: readonly StoredRunner[],
): ReadonlyMap<string, string> => {
  const homes = new Set(critters.map(({ home }) => home));

  return new Map(
    [...homes].flatMap((home) => [
      ...assignWithin(
        critters.filter((critter) => critter.home === home),
        liveRunners.filter((runner) => runner.home === home),
      ),
    ]),
  );
};
