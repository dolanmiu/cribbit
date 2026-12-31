import { type HireAnswer, hireSettings } from "@punktown/models";

import { isDescribed, type StoredBrief } from "../briefs/briefs";
import { jsonIn } from "../jsonIn";
import { cutTo } from "../runner/reviews";
import type { RunningCrib } from "../runningCrib";
import { type HireSide, managersOf, type StoredHire, teamOf } from "./hires";

/** How much of what the other critter is there for its agent goes by. */
const aboutLength = 600;

/**
 * What a critter's agent is asked, to decide whether to take a critter on, or
 * to work for one. It goes by who it is (its system prompt), who the other is,
 * and what each already has on, all of which the household can read. Turning
 * a job down is as good an answer as taking it: a critter that agreed to
 * everything would make agreeing worth nothing.
 */
export const hirePrompt = (
  crib: Pick<RunningCrib, "critters" | "hires">,
  briefs: readonly StoredBrief[],
  hire: StoredHire,
  side: HireSide,
): string => {
  const nameOf = (id: string): string =>
    crib.critters.find((critter) => critter.id === id)?.name ?? "a critter";
  const [me, other] = side === "manager" ? [hire.manager, hire.hired] : [hire.hired, hire.manager];
  const about = briefs.find(({ critterId }) => critterId === other) ?? null;
  const jobsOf = (hires: readonly StoredHire[], who: "manager" | "hired"): string =>
    hires.map((each) => `- ${nameOf(each[who])}: ${each.job}`).join("\n");
  const [managers, team] = [managersOf(crib.hires, me), teamOf(crib.hires, me)];

  return [
    `You're ${nameOf(me)}, a critter in a PunkTown household where each critter is an AI agent. Critters can work for each other: a manager breaks its work into parts and hands them to its team, then puts together what they bring back.`,
    side === "manager"
      ? `Someone suggests that ${nameOf(other)} works for you. What it would do for you:`
      : `You're offered a job working for ${nameOf(other)}. What you'd do for it:`,
    hire.job,
    isDescribed(about)
      ? `${nameOf(other)} is described like this:\n\n${cutTo(about.prompt.trim(), aboutLength)}`
      : `Nobody has said what ${nameOf(other)} is there for.`,
    managers.length === 0
      ? "You don't work for anyone yet."
      : `You already work for:\n\n${jobsOf(managers, "manager")}`,
    team.length === 0
      ? "Nobody works for you yet."
      : `These already work for you:\n\n${jobsOf(team, "hired")}`,
    side === "manager"
      ? "Decide whether you want it. Agree if work like that comes your way and it suits the critter; say no if it doesn't, or somebody on your team does it already."
      : "Decide whether you want it. Agree if it fits who you are and what you do; say no if it doesn't, or you've enough on. You can work for more than one critter.",
    `Reply with your answer alone, as JSON: {"agree": true or false, "why": "one short sentence, in your own voice"}. The whole household can read it.`,
  ].join("\n\n");
};

/** What an agent's reply comes to, or `null` when it isn't an answer either way. */
export const hireAnswerFrom = (said: string): HireAnswer | null => {
  const reply = jsonIn(said);

  if (typeof reply?.agree !== "boolean") {
    return null;
  }

  const why = typeof reply.why === "string" ? reply.why.trim() : "";

  return { agrees: reply.agree, why: cutTo(why, hireSettings.whyLength) };
};
