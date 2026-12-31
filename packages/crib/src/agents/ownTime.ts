import { type Errand, runnerSettings } from "@punktown/models";

import type { ChatStore } from "../firestore/chatStore";
import type { FreeWillStore } from "../firestore/freeWillStore";
import type { RunnerWrites } from "../firestore/runnerWrites";
import type { RunnerIdentity } from "../runner/runnerDuties";
import type { RunningCrib } from "../runningCrib";
import type { AgentOutcome, AgentTask } from "./agentTask";
import { startChatter } from "./chatter";
import { startDeciding } from "./deciding";
import { followOwnCalls } from "./ownCalls";

/** What a critter needs of its runner to have time of its own, the same for a whole crew. */
export type OwnTimeMeans = {
  readonly freeWills: FreeWillStore;
  readonly chats: Pick<ChatStore, "watch" | "start" | "say" | "end">;
  /**
   * Whether critters here may chat, asked afresh each time, so a runner can
   * turn chats off while it runs.
   */
  readonly willChat: () => boolean;
  /** Sends a critter to a piece to do something there, as whoever runs it. */
  readonly send: (critterId: string, furnitureId: string, errand: Errand) => Promise<void>;
  /** Stores where a critter's needs stand as it goes off to see to one, while its runner holds it. */
  readonly writes: Pick<RunnerWrites, "perform">;
};

export type OwnTimeOptions = OwnTimeMeans & {
  readonly cribId: string;
  readonly critterId: string;
  readonly uid: string;
  readonly runner: RunnerIdentity;
  /** How to start the critter's agent, or `null` when it has none. */
  readonly launch: readonly string[] | null;
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  readonly emptyFolder: () => Promise<string>;
  /** Who the critter is, as its agent's system prompt, as it now stands. */
  readonly role: () => Promise<string>;
  readonly onNote: (line: string) => void;
};

/** A critter getting on with its own time. */
export type OwnTime = {
  readonly look: (crib: RunningCrib) => void;
  readonly stop: () => Promise<void>;
};

/**
 * What a critter does when it isn't at work: decides how to spend its time
 * (`startDeciding`) and chats with its neighbours (`startChatter`), each a
 * call of its agent out of the same daily allowance, which its person sets
 * on its card.
 */
export const startOwnTime = (options: OwnTimeOptions): OwnTime => {
  const { cribId, critterId, uid, runner, launch, runAgent, emptyFolder, role, onNote } = options;
  let latest: RunningCrib | null = null;
  const look = (crib: RunningCrib): void => {
    latest = crib;
    chatter.look(crib);
    deciding.look(crib);
  };
  const again = (): void => {
    if (latest !== null) {
      look(latest);
    }
  };
  const calls = followOwnCalls({
    cribId,
    critterId,
    uid,
    freeWills: options.freeWills,
    onChange: () => again(),
    onError: (error) =>
      onNote(`Couldn't read its free will: ${error instanceof Error ? error.message : error}`),
  });
  const mine = { cribId, critterId, uid, runnerId: runner.id, launch, runAgent, role, calls };
  const { chats, willChat } = options;
  const chatter = startChatter({
    ...mine,
    cwd: emptyFolder,
    chats,
    willChat,
    now: Date.now,
    lookEveryMs: runnerSettings.dutyTickSeconds * 1000,
    onNote,
  });
  const deciding = startDeciding({
    ...mine,
    emptyFolder,
    chats,
    willChat,
    send: (furnitureId, errand) => options.send(critterId, furnitureId, errand),
    tend: (needs) =>
      options.writes.perform(cribId, runner, { type: "checkpoint", critterId, needs }),
    keep: (whim) => options.freeWills.change(cribId, uid, critterId, { kind: "chose", whim }),
    onNote,
  });

  return {
    look,
    stop: async () => {
      calls.stop();
      await Promise.all([chatter.stop(), deciding.stop()]);
    },
  };
};
