import type { McpServer } from "@agentclientprotocol/sdk";

import { limits } from "@punktown/models";

import type { NewKeepsake } from "../firestore/keepsakeStore";
import type { AgentOutcome } from "./agentTask";

/**
 * Where an agent does one task: a git worktree of its own, so several agents
 * can work on one checkout at once, or the checkout itself, measured so the
 * task's report can say what git shows it did.
 */
export type Workplace = {
  readonly cwd: string;
  /** What the agent is told of where it works, ahead of the task; empty when there's nothing to tell. */
  readonly brief: string;
  /**
   * Tidies the place away once the task is over, and says where its work
   * was left, for whoever looks it over; `null` when it left nothing.
   */
  readonly leave: () => Promise<string | null>;
  /**
   * Delivers finished work as a pull request, once the place is left: pushes
   * its branch and opens one, or finds the one already open for it. Only a
   * place on a branch of its own can; work done in the checkout itself stays
   * where the person left it.
   */
  readonly deliver?: (work: PullRequestWords) => Promise<Delivered>;
};

/** What a pull request says: the task, and what its agent said it did. */
export type PullRequestWords = { readonly title: string; readonly body: string };

/** What came of delivering work as a pull request. */
export type Delivered = {
  /** What the task's report says of it. */
  readonly line: string;
  /** The pull request's address, left as the task's keepsake; `null` when none was opened. */
  readonly pullRequest: string | null;
};

/**
 * Makes the place an agent does a task in, from the task's id and title, and
 * whether its work is to be delivered as a pull request, which a place makes
 * ready for: on a branch of its own, from what the remote has.
 */
export type Workplaces = (task: {
  readonly id: string;
  readonly title: string;
  readonly pullRequest?: boolean;
}) => Promise<Workplace>;

/** The keepsake a pull request finished work was delivered in is left as, for its task. */
export const pullRequestKeepsake = (
  task: { readonly id: string; readonly critterId: string; readonly title: string },
  address: string,
): NewKeepsake => ({
  id: crypto.randomUUID(),
  taskId: task.id,
  critterId: task.critterId,
  title: `Pull request: ${task.title}`.slice(0, limits.title),
  place: "web",
  where: address,
});

/** What a task asking for a pull request says where nothing could open one. */
const nowhereToDeliver: Delivered = {
  line: "Its work stays where it was done, which had no branch of its own to open a pull request from.",
  pullRequest: null,
};

/**
 * Where a checkout's own critter does a task: in the checkout, but for work
 * delivered as a pull request, which needs a branch of its own, so it's done
 * `apart`, in a worktree as a crewmate's is, leaving the person's checkout be.
 * The terminal and the desktop app both place their checkout's tasks so.
 */
export const ownPlace = (
  checkout: string,
  inCheckout: Workplaces | undefined,
  apart: Workplaces | undefined,
): Workplaces | undefined =>
  apart === undefined
    ? inCheckout
    : async (task) =>
        task.pullRequest === true
          ? apart(task)
          : (inCheckout?.(task) ?? { cwd: checkout, brief: "", leave: async () => null });

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Runs a task's agent where the task is done, with the tools it gets, then
 * tidies the place away. The agent starts at once when the tools are to hand
 * and it works in the checkout, waiting only on a sign-in to refresh or a
 * place to work. An agent that fails to start fails its task, as does a
 * place that couldn't be made, which leaves nothing behind. Work to be
 * delivered as a pull request is, once it's done rather than only paused.
 */
export const workIn = async <Place extends Workplace>(
  place: Promise<Place> | null,
  servers: readonly McpServer[] | Promise<readonly McpServer[]>,
  start: (mcpServers: readonly McpServer[], place: Place | null) => Promise<AgentOutcome>,
  delivery?: {
    readonly title: string;
    /** Whether the work is ready to deliver, as its agent ends its turn. */
    readonly isReady: () => boolean;
  },
): Promise<{
  readonly outcome: AgentOutcome;
  readonly left: string | null;
  readonly pullRequest: string | null;
}> => {
  const outcome = await (
    servers instanceof Promise || place !== null
      ? Promise.all([servers, place]).then(([given, at]) => start(given, at))
      : start(servers, null)
  ).catch((error: unknown): AgentOutcome => ({ ok: false, summary: messageOf(error) }));
  const left =
    place === null
      ? null
      : await place.then(
          (at) =>
            at
              .leave()
              .catch((error: unknown) => `Its workplace wasn't tidied away: ${messageOf(error)}`),
          (): null => null,
        );
  const delivered =
    delivery === undefined || !outcome.ok || !delivery.isReady()
      ? null
      : await deliverFrom(place, {
          title: delivery.title,
          body: outcome.said ?? outcome.summary,
        });

  return {
    outcome,
    left:
      [left, delivered?.line].filter((line): line is string => line != null).join("\n\n") || null,
    pullRequest: delivered?.pullRequest ?? null,
  };
};

/** Has finished work delivered as a pull request from `place`, saying why where it wasn't. */
const deliverFrom = async (
  place: Promise<Workplace> | null,
  words: PullRequestWords,
): Promise<Delivered | null> => {
  const at = await place?.catch((): null => null);

  // A place that couldn't be made has already failed its task.
  if (place != null && at == null) {
    return null;
  }

  return at?.deliver === undefined
    ? nowhereToDeliver
    : at.deliver(words).catch((error: unknown) => ({
        line: `Couldn't open a pull request: ${messageOf(error)}`,
        pullRequest: null,
      }));
};
