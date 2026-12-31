import type { BriefDocument } from "@punktown/models";

/** Who a critter is and where it works, as every reader sees it. */
export type StoredBrief = Pick<BriefDocument, "prompt" | "workstation" | "writtenBy"> & {
  readonly critterId: string;
};

/** A critter whose person has taken back who it is: at a computer, with its agent as it comes. */
export const asItComes = { prompt: "", workstation: "computer" } as const;

/** Whether a critter has been described, rather than never, or taken back since. */
export const isDescribed = (brief: Pick<StoredBrief, "prompt"> | null): brief is StoredBrief =>
  brief !== null && brief.prompt.trim() !== "";

/** What a critter at a writing desk is told of how it works, since no files or commands are to hand. */
const atWritingDesk =
  "You work through the tools you're given, and nothing else: you have no files and no commands " +
  "of your own. If a task needs something none of your tools can do, say so plainly rather than " +
  "guessing or making something up.";

/** What every critter's agent is told it is, before anything its person says of it. */
const villager = (name: string): string =>
  `You are ${name}, a critter in a PunkTown household: a village where each critter is an AI agent ` +
  "with a life of its own.";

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
    `${villager(name)} The person you work for describes you like this:`,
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

/**
 * Who a critter is to its agent off work, when it decides what to do or
 * chats. One nobody has described is still a villager then, not the coding
 * agent it comes as, which also keeps each of those calls to a few words.
 */
export const roleOffWork = (name: string, brief: StoredBrief | null, uid: string): string =>
  ownRole(name, brief, uid) ?? villager(name);
