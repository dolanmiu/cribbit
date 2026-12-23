import { isDescribed, roleOf, type StoredBrief } from "../briefs/briefs";
import type { Workplace } from "./workplace";

/**
 * A critter at its workstation for one task: where its agent works, who it is
 * there, and what it can reach.
 */
export type Post = Workplace & {
  /** Who the critter is, as its agent's system prompt; `null` for an agent as it comes. */
  readonly role: string | null;
  /** Whether its agent works through the village's tools alone, with its own left off. */
  readonly villageToolsOnly: boolean;
};

export type PostOptions = {
  /** Who the critter is, as it now stands. */
  readonly brief: () => Promise<StoredBrief | null>;
  /** The critter's name, as the household has it. */
  readonly name: string;
  /** The person whose computer this is, whose word is the only one followed. */
  readonly uid: string;
  /** An empty folder on this computer, where a critter at a writing desk works. */
  readonly emptyFolder: () => Promise<string>;
  /** Makes the place a critter at a computer works in: its checkout, or a worktree of it. */
  readonly atComputer: () => Promise<Workplace>;
  /** Tells the person something about it. */
  readonly note: (line: string) => void;
};

/**
 * Seats a critter for a task, by what the person running it says it is. A
 * critter nobody has described works at a computer with its agent as it comes.
 *
 * Only the word of the person whose computer this is counts, since it decides
 * what an agent does there. One somebody else wrote isn't followed, and the
 * critter keeps to a writing desk until its own person says otherwise: they
 * may have sat it there themselves before it was written over, so it's never
 * handed their files on somebody else's say.
 *
 * What it is can't be guessed at, so failing to read it fails the task.
 */
export const postFor = async (options: PostOptions): Promise<Post> => {
  const { name, uid, note } = options;
  const brief = await options.brief().catch((error: unknown) => {
    throw new Error(
      `Couldn't read who ${name} is, so its agent wasn't started: ${error instanceof Error ? error.message : String(error)}`,
    );
  });
  const own = brief === null || brief.writtenBy === uid;

  if (!own) {
    note(
      `Someone else wrote who ${name} is, so its agent doesn't follow it, and works without your files. Write your own on its card.`,
    );
  }

  if (own && brief?.workstation !== "writing-desk") {
    return {
      ...(await options.atComputer()),
      role: isDescribed(brief) ? roleOf(name, brief) : null,
      villageToolsOnly: false,
    };
  }

  return {
    cwd: await options.emptyFolder(),
    brief: "",
    leave: async () => null,
    role: own && isDescribed(brief) ? roleOf(name, brief) : null,
    villageToolsOnly: true,
  };
};
