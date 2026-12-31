import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { hireSettings } from "@punktown/models";

import { waitAtMost } from "../agents/waitAtMost";
import type { HireStore, NewHire } from "../firestore/hireStore";
import type { HouseholdStore } from "../firestore/householdStore";
import { hireStanding, managersOf, type StoredHire, teamOf, whyNotHire } from "../hires/hires";
import { isLive } from "../runner/runnerDuties";
import type { CritterGoes } from "./pieceKeeping";
import { said } from "./said";

/** Who the team tools act for, and where they offer a job and hear what comes of it. */
export type TeamToolsContext = CritterGoes & {
  readonly cribId: string;
  /** The critter whose agent is using them. */
  readonly critterId: string;
  /** Whoever runs it, who offers as it. */
  readonly uid: string;
  readonly household: Pick<HouseholdStore, "read">;
  readonly hires: Pick<HireStore, "watch" | "offer" | "end">;
  readonly newId: () => string;
};

/**
 * The tools for taking critters on and letting them go. Only a manager's own
 * agent offers a job for it, which says it agrees, and the other critter's own
 * agent decides, wherever it runs, so both have agreed or nobody is hired.
 */
export const registerTeamTools = (server: McpServer, context: TeamToolsContext): void => {
  const { cribId, critterId, uid, household, hires, newId, goTo } = context;

  /** Makes the offer, and waits for the other critter to say what it makes of it. */
  const offerAndHear = async (hire: NewHire, signal: AbortSignal) => {
    let stopWatching = (): void => {};
    const settled = new Promise<StoredHire>((resolve, reject) => {
      stopWatching = hires.watch(
        cribId,
        hire.manager,
        hire.hired,
        (now) => {
          if (now?.offerId === hire.offerId && hireStanding(now) !== "offered") {
            resolve(now);
          }
        },
        reject,
      );
      hires.offer(cribId, uid, hire).catch(reject);
    });

    return waitAtMost(settled, hireSettings.decideWithinSeconds * 1000, signal).finally(() =>
      stopWatching(),
    );
  };

  server.registerTool(
    "offer_job",
    {
      title: "Offer another critter a job",
      description:
        "Walks over to another of the household's critters and offers it a job working for you, " +
        "then tells you what it said. If it agrees, it's on your team for good, and you can give " +
        "it parts of your work. It decides for itself, so say plainly what it would do for you. " +
        "Use it when someone asks you to put a team together, or when work like this will keep " +
        "coming your way and another critter suits it better; list_critters says what each is " +
        "about and who works for whom. The whole household can see who works for you.",
      inputSchema: z.object({
        critter_id: z.string().describe("Which critter, from list_critters"),
        job: z
          .string()
          .describe(`What it would do for you, in up to ${hireSettings.jobLength} characters`),
      }),
    },
    async ({ critter_id, job }, { mcpReq: { signal } }) => {
      const words = job.trim();

      if (words.length === 0 || words.length > hireSettings.jobLength) {
        return said(`Say what the job is in 1 to ${hireSettings.jobLength} characters.`, true);
      }

      const read = await household.read(cribId);
      const cannot = whyNotHire(read, critterId, critter_id);

      if (cannot !== null) {
        return said(cannot, true);
      }

      const name = read.critters.find(({ id }) => id === critter_id)?.name ?? "It";
      const runner = read.runners.find(({ id }) => id === read.holders.get(critter_id));
      const awake = runner !== undefined && isLive(runner, Date.now());

      const hire: NewHire = {
        offerId: newId(),
        manager: critterId,
        hired: critter_id,
        job: words,
        managerAnswer: { agrees: true, why: "I made the offer." },
      };

      await goTo?.({ critterId: critter_id });

      const settled = awake
        ? await offerAndHear(hire, signal)
        : await hires.offer(cribId, uid, hire).then(() => "asleep" as const);

      if (typeof settled === "string") {
        return said(
          `${name} ${awake ? "hasn't decided yet" : "is asleep, since the computer that runs it is off"}. ` +
            "The offer stands until it does, so carry on without it for now.",
        );
      }

      const why = settled.hiredAnswer?.why ?? "";

      return hireStanding(settled) === "hired"
        ? said(`${name} works for you now. It said: ${why}`)
        : said(`${name} turned the job down. It said: ${why}`);
    },
  );

  server.registerTool(
    "end_job",
    {
      title: "End a job",
      description:
        "Ends a job between you and another critter: lets go one that works for you, or stops " +
        "working for one that manages you. Work already handed over carries on. Do it when the " +
        "person asks you to, or the job is plainly over.",
      inputSchema: z.object({
        critter_id: z.string().describe("The other critter, from list_critters"),
      }),
    },
    async ({ critter_id }) => {
      const read = await household.read(cribId);
      const name = read.critters.find(({ id }) => id === critter_id)?.name ?? "That critter";
      const worksForMe = teamOf(read.hires, critterId).some(({ hired }) => hired === critter_id);
      const managesMe = managersOf(read.hires, critterId).some(
        ({ manager }) => manager === critter_id,
      );

      if (!worksForMe && !managesMe) {
        return said(`${name} doesn't work for you, and you don't work for it.`, true);
      }

      await (worksForMe
        ? hires.end(cribId, critterId, critter_id)
        : hires.end(cribId, critter_id, critterId));

      return said(
        worksForMe
          ? `${name} doesn't work for you any more.`
          : `You don't work for ${name} any more.`,
      );
    },
  );
};
