import type { ViewState } from "@punktown/core/ui/views/ViewFrame/ViewFrame";
import { type StoredView, type StoredViewReading, viewTaskInHand } from "@punktown/crib";

import type { CribSnapshot } from "../../../crib/cribSnapshot";

/** What a view's critter is called, once it may have moved out. */
export const nameOf = (
  critterId: string | null | undefined,
  critters: CribSnapshot["critters"],
): string => {
  return critters.find(({ id }) => id === critterId)?.name ?? "A critter that's left";
};

const taskWords: Readonly<Record<string, (name: string) => string>> = {
  queued: (name) => `Next on ${name}’s list to build`,
  blocked: (name) => `${name} needs an answer before going on`,
};

/**
 * How a view stands, as its frame says it. Being built comes first, since
 * whatever else is wrong is about to be put right. Being broken comes before
 * nobody's computer being open, since asking for a fix can be done anyway.
 */
export const viewStanding = (
  view: StoredView,
  reading: StoredViewReading | null,
  crib: Pick<CribSnapshot, "critters" | "tasks">,
  isAsking: boolean,
): ViewState => {
  const task = viewTaskInHand(crib.tasks, view.furnitureId);
  const reason = reading?.problem ?? "";

  if (task !== undefined) {
    const words = taskWords[task.state] ?? ((name: string) => `${name} is building this view`);

    return { is: "building", words: words(nameOf(task.critterId, crib.critters)) };
  }

  if (isAsking || reading === null) {
    return { is: "reading" };
  }

  if (reading.trouble === "changed") {
    return { is: "broken", reason, since: new Date(reading.triedAtMs) };
  }

  // Its critter's runner is what reads it, on whichever computer has it.
  if (!crib.critters.some(({ id, runner }) => id === view.critterId && runner !== null)) {
    return { is: "asleep" };
  }

  return reading.trouble === "unreachable" ? { is: "unreachable", reason } : { is: "ready" };
};
