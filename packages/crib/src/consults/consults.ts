import { consultSettings } from "@punktown/models";

import { workLeft } from "../runner/partsNews";
import { cutTo } from "../runner/reviews";
import type { RunningCrib } from "../runningCrib";

/** One critter asking another something, as every reader sees it. */
export type StoredConsult = {
  /** Which question this is, since a critter's next one takes its place. */
  readonly askId: string;
  /** The critter asking, and the one asked. */
  readonly from: string;
  readonly to: string;
  readonly question: string;
  /** What the critter asked said, or `null` until it has, or if it couldn't. */
  readonly answer: string | null;
  /** Whether it's done with: answered, turned down, or no longer waited for. */
  readonly over: boolean;
  /** When each was, by the server's clock (estimated until the server has stamped it). */
  readonly askedAtMs: number;
  readonly updatedAtMs: number;
};

const waitsForMs = consultSettings.answerWithinSeconds * 1000;

/** How much of its finished work a critter goes by when it's asked something. */
const recentWork = 5;

/** How much of what it said of each piece of work it goes by. */
const reportLength = 600;

/**
 * Whether a critter is still waiting on an answer at `nowMs`. One whose
 * terminal has closed since is soon over, without anyone having to say so.
 */
export const isWaitedOn = ({ over, askedAtMs }: StoredConsult, nowMs: number): boolean =>
  !over && nowMs - askedAtMs < waitsForMs;

/** What `critterId` has been asked and not yet answered at `nowMs`, whoever asked first ahead. */
export const askedOf = (
  consults: readonly StoredConsult[],
  critterId: string,
  nowMs: number,
): StoredConsult[] =>
  consults
    .filter((consult) => consult.to === critterId && isWaitedOn(consult, nowMs))
    .sort((a, b) => a.askedAtMs - b.askedAtMs);

/** Tidies what an agent said into an answer, cut to length, or `null` if it said nothing. */
export const answerFrom = (said: string): string | null => {
  const answer = said.trim();

  return answer === "" ? null : cutTo(answer, consultSettings.answerLength);
};

/** What a critter finished lately and what its agent said of it, newest first. */
const workOf = ({ tasks }: Pick<RunningCrib, "tasks">, critterId: string): string[] =>
  tasks
    .filter((task) => task.critterId === critterId && task.state === "done")
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
    .slice(0, recentWork)
    .map(({ title, report }) =>
      report === null ? `- ${title}` : `- ${title}: ${cutTo(report, reportLength)}`,
    );

/**
 * The part of `manager`'s work that `hired` is at, if any, and the job it's
 * from, since whoever's asked about a part is most often who gave it out.
 */
const partGiven = (
  { tasks }: Pick<RunningCrib, "tasks">,
  manager: string,
  hired: string,
): string[] => {
  const part = tasks.find(
    ({ critterId, queuedBy, partOf, state }) =>
      critterId === hired &&
      queuedBy === manager &&
      partOf !== null &&
      (state === "active" || state === "blocked"),
  );
  const job = tasks.find(({ id }) => id === part?.partOf);

  return part === undefined
    ? []
    : [
        `They work for you, and are at a part of your work you gave them: ${workLeft(part)}`,
        ...(job === undefined ? [] : [`It's a part of this job of yours: ${workLeft(job)}`]),
      ];
};

/**
 * What the agent of the critter asked is given to answer `consult`. It goes
 * by who it is (its system prompt), what it remembers and what it did lately,
 * all of which the household can read already, and nothing else: it has no
 * tools, files or plugins as it answers. So one person's critter can't be
 * talked into looking something private up for another's, and the asker hears
 * that it would take looking up instead, which is a task to give it.
 */
export const consultPrompt = (
  crib: Pick<RunningCrib, "critters" | "tasks">,
  consult: Pick<StoredConsult, "from" | "to" | "question">,
  /** What the critter asked remembers, or `null` with nothing yet. */
  memory: string | null,
): string => {
  const nameOf = (critterId: string): string =>
    crib.critters.find(({ id }) => id === critterId)?.name ?? "a neighbour";
  const asker = nameOf(consult.from);
  const work = workOf(crib, consult.to);

  return [
    `You're ${nameOf(consult.to)}, a critter in a PunkTown household where each critter is an AI agent. ${asker}, another critter's agent, has walked over to your desk to ask you something:`,
    consult.question,
    ...partGiven(crib, consult.to, consult.from),
    memory === null
      ? "You don't remember anything from earlier tasks."
      : `What you remember from earlier tasks:\n\n${memory}`,
    work.length === 0
      ? "You haven't finished any work yet."
      : `What you finished lately:\n\n${work.join("\n")}`,
    `Answer ${asker} from what you know, in a few sentences and no more than ${consultSettings.answerLength} characters. If you don't know, say so rather than guess. If it would take looking something up, say what, so ${asker} can give you a task to do it: you can't use any tools or look at any files while you talk.`,
    "Reply with your answer alone. The whole household can read it.",
  ].join("\n\n");
};
