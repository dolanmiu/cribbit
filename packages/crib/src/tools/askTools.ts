import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { consultSettings } from "@punktown/models";

import { waitAtMost } from "../agents/waitAtMost";
import type { StoredConsult } from "../consults/consults";
import type { ConsultStore } from "../firestore/consultStore";
import type { HouseholdStore } from "../firestore/householdStore";
import { isLive } from "../runner/runnerDuties";
import type { CritterGoes } from "./pieceKeeping";
import { said } from "./said";

/** Who the asking tool acts for, and where it puts a question and hears the answer. */
export type AskToolsContext = Required<CritterGoes> & {
  readonly cribId: string;
  /** The critter asking. */
  readonly critterId: string;
  /** Whoever runs it, who asks as it. */
  readonly uid: string;
  readonly household: Pick<HouseholdStore, "read">;
  readonly consults: Pick<ConsultStore, "watch" | "ask" | "giveUp">;
  readonly newId: () => string;
};

/** What to do instead of asking a critter that can't answer. */
const carryOn = "Carry on without, or give it a task with queue_task to find out.";

/** `answerWithinSeconds`, as an agent reads it. */
const patience = `${consultSettings.answerWithinSeconds / 60} minutes`;

/**
 * The tool for asking another critter something. The critters are agents who
 * each know something the others don't: who they are, what they've learned and
 * what they've done. So one that needs it walks over and asks, and stands
 * there for the answer, as people do.
 */
export const registerAskTools = (server: McpServer, context: AskToolsContext): void => {
  const { cribId, critterId, uid, household, consults, newId, goTo } = context;
  let asked = 0;

  /** Puts `question` to `to`, and waits for whoever runs it to answer or say it can't. */
  const ask = async (to: string, question: string, signal: AbortSignal) => {
    const askId = newId();
    let stopWatching = (): void => {};
    const over = new Promise<StoredConsult>((resolve, reject) => {
      stopWatching = consults.watch(
        cribId,
        (all) => {
          const mine = all.find((consult) => consult.askId === askId);

          if (mine?.over === true) {
            resolve(mine);
          }
        },
        reject,
      );
      consults.ask(cribId, uid, { askId, from: critterId, to, question }).catch(reject);
    });

    return waitAtMost(over, consultSettings.answerWithinSeconds * 1000, signal).finally(() =>
      stopWatching(),
    );
  };

  server.registerTool(
    "ask_critter",
    {
      title: "Ask another critter something",
      description:
        "Walks over to another of the household's critters and asks it something, then gives you " +
        "its answer. Each critter knows its own field: who it is, what it has learned and what " +
        "it finished lately. Use it when one of them would know what you need, such as asking " +
        "whoever looks after the bills when one is due; list_critters says what each is about. " +
        "Its agent knows nothing of your task, so put everything it needs in the question. It " +
        "answers from what it already knows, without looking anything up: give it a task with " +
        "queue_task for that. The whole household can read what you ask and what it says.",
      inputSchema: z.object({
        critter_id: z.string().describe("Which critter, from list_critters"),
        question: z
          .string()
          .describe(`What to ask it, in up to ${consultSettings.questionLength} characters`),
      }),
    },
    async ({ critter_id, question }, { mcpReq: { signal } }) => {
      const words = question.trim();

      if (words.length === 0 || words.length > consultSettings.questionLength) {
        return said(`Ask in 1 to ${consultSettings.questionLength} characters.`, true);
      }

      if (critter_id === critterId) {
        return said("That's you: read_memory says what you remember.", true);
      }

      if (asked >= consultSettings.askedByOneAgent) {
        return said(
          `You've asked ${consultSettings.askedByOneAgent} questions already: carry on with what you know.`,
          true,
        );
      }

      const { critters, runners, holders } = await household.read(cribId);
      const critter = critters.find(({ id }) => id === critter_id);

      if (critter === undefined) {
        return said(`No critter has the id ${critter_id}: list_critters lists them.`, true);
      }

      const { name, home } = critter;
      const runner = runners.find(({ id }) => id === holders.get(critter_id));

      if (home === null) {
        return said(`${name} has no agent, so there's nobody to answer.`, true);
      }

      if (runner === undefined || !isLive(runner, Date.now())) {
        return said(
          `${name} is asleep, since the computer that runs it is off or its terminal is closed. ` +
            "A task given it with queue_task waits until it wakes.",
          true,
        );
      }

      asked += 1;
      await goTo({ critterId: critter_id });

      const heard = await ask(critter_id, words, signal);

      if (typeof heard === "string") {
        await consults.giveUp(cribId, critterId).catch(() => {});

        return said(`${name} didn't answer within ${patience}. ${carryOn}`, true);
      }

      return heard.answer === null
        ? said(`${name} couldn't answer. ${carryOn}`, true)
        : said(`${name} says:\n\n${heard.answer}`);
    },
  );
};
