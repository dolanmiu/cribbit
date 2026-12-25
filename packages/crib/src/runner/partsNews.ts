import type { QueuedTask, RunningCrib } from "../runningCrib";
import { isSettled, isStuck, partsAwaited, partsOf } from "./parts";

type Household = Pick<RunningCrib, "tasks" | "critters">;

/** What a task asks for: its title, and under it whatever its agent needs to know beyond that. */
export const workLeft = ({ title, instructions }: QueuedTask): string =>
  instructions === null ? title : `${title}\n\n${instructions}`;

/** How a part stands, in words its manager's agent acts on. */
const standingOf = (part: QueuedTask, crib: Household): string => {
  if (part.state === "done") {
    return `done. It said:\n\n${part.report ?? "Done."}`;
  }

  if (part.state === "failed") {
    return `${part.stop === null ? "didn't finish" : "was stopped"}:\n\n${part.report ?? "It stopped before it finished."}`;
  }

  if (isStuck(part, crib)) {
    return "can't start, since work it waits for didn't finish or was taken back.";
  }

  return part.state === "queued" && part.session === null
    ? "not started yet."
    : "still being worked on.";
};

const lineOf = (part: QueuedTask, crib: Household): string => {
  const who = crib.critters.find(({ id }) => id === part.critterId)?.name ?? "a critter";

  return `- “${part.title}”, which ${who} has (task_id ${part.id}): ${standingOf(part, crib)}`;
};

/**
 * How the parts of `job` stand, for the agent that shared it out, as it's
 * woken: what each critter did, in its own words, and what to do about it.
 * What someone told it while it waited comes first, since that may be all it
 * was woken for, with parts still to come in.
 */
export const partsNews = (job: QueuedTask, crib: Household): string => {
  const parts = partsOf(job.id, crib);
  const waiting = partsAwaited(job.id, crib).length > 0;

  return [
    ...(job.message === null
      ? []
      : [`Someone in the household says of this job: ${job.message.text}`]),
    parts.length === 0
      ? "Every part of the job you shared out has been taken back, so none of it is coming."
      : `How the parts of the job you shared out stand:\n\n${parts.map((part) => lineOf(part, crib)).join("\n\n")}\n\n` +
        "Any you gave out that isn't here has been taken back.",
    waiting
      ? "Some are still to come in. See to what you can now, then end your turn: you're woken again once they're all in."
      : "Nothing more is coming in. Check what each did against what the job needs, rather than " +
        "take its word for it. Send back what falls short with send_back, and share out or do " +
        "whatever's still missing. Once the whole job is done, end with what came of it, for " +
        "whoever asked you: they hear only what you tell them.",
  ].join("\n\n");
};

/** The parts of `jobId` nothing more will come of, which its agent hears of as it's taken up. */
export const settledParts = (
  jobId: string,
  crib: Pick<RunningCrib, "tasks">,
): ReadonlySet<string> =>
  new Set(
    partsOf(jobId, crib)
      .filter((part) => isSettled(part, crib))
      .map(({ id }) => id),
  );
