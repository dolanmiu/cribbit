import type { BriefDocument } from "@cribbit/models";

import { isLive } from "../runner/runnerDuties";
import type { RunningCrib } from "../runningCrib";

/** Who a critter is and where it works, as every reader sees it. */
export type StoredBrief = Pick<BriefDocument, "prompt" | "workstation" | "writtenBy"> & {
  readonly critterId: string;
};

/** A critter whose person has taken back who it is: at a computer, with its agent as it comes. */
export const asItComes = { prompt: "", workstation: "computer" } as const;

/** Whether a critter has been described, rather than never, or taken back since. */
export const isDescribed = (brief: Pick<StoredBrief, "prompt"> | null): brief is StoredBrief =>
  brief !== null && brief.prompt.trim() !== "";

/**
 * Whether `uid` may say who a critter is at `nowMs`, as the rules have it: the
 * person whose computer runs the critter now, and while none does, whoever
 * said it last.
 */
export const mayBrief = (
  crib: Pick<RunningCrib, "critters" | "runners">,
  critterId: string,
  brief: StoredBrief | null,
  uid: string,
  nowMs: number,
): boolean => {
  const held = crib.critters.find(({ id }) => id === critterId)?.runner ?? null;
  const runner = crib.runners.find(({ id }) => id === held);

  return runner !== undefined && isLive(runner, nowMs)
    ? runner.uid === uid
    : brief?.writtenBy === uid;
};

/** What a critter at a writing desk is told of how it works, since no files or commands are to hand. */
const atWritingDesk =
  "You work through the tools you're given, and nothing else: you have no files and no commands " +
  "of your own. If a task needs something none of your tools can do, say so plainly rather than " +
  "guessing or making something up.";

/**
 * Who a critter is, as its agent's system prompt: its name, what the person
 * running it wrote, and how it works. It's worked out afresh for each task,
 * so a change is followed from the next one on.
 */
export const roleOf = (
  name: string,
  { prompt, workstation }: Pick<StoredBrief, "prompt" | "workstation">,
): string =>
  [
    `You are ${name}, a critter in a Cribbit household: a village where each critter is an AI agent ` +
      "with a life of its own. The person you work for describes you like this:",
    prompt.trim(),
    ...(workstation === "writing-desk" ? [atWritingDesk] : []),
  ].join("\n\n");

/**
 * Who a critter is to an agent on `uid`'s computer: only their own word counts
 * there, so one somebody else wrote is passed over, as is one never written or
 * taken back. Its agent is then as it comes, and this is `null`.
 */
export const ownRole = (name: string, brief: StoredBrief | null, uid: string): string | null =>
  isDescribed(brief) && brief.writtenBy === uid ? roleOf(name, brief) : null;
