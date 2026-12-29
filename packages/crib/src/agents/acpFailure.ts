import { RequestError } from "@agentclientprotocol/sdk";

import type { AgentKey } from "../keys/agentKeys";

/** JSON-RPC's code for a request an agent refuses until someone signs in to it. */
const authRequired = -32000;

/** What the protocol puts before every unexpected failure, which tells nobody anything. */
const boilerplate = /^Internal error(: )?/u;

/** What an agent's error says went wrong, wherever in it the agent put that. */
const reasonIn = ({ message, data }: RequestError): string => {
  const details = (data as { readonly details?: unknown } | null | undefined)?.details;
  const said = message.replace(boilerplate, "").trim();

  return said === "" && typeof details === "string" ? details.trim() : said;
};

/**
 * Why a task failed, when its agent answered with an error, or `null` for
 * any other failure, such as a connection that broke because it died.
 *
 * The two need telling apart: an agent that answers is still running, as one
 * at its usage limit is, so waiting for it to exit to learn what went wrong
 * would leave its critter at work for good.
 *
 * `key` is the person's key it was given, if any, so they know which to mend.
 */
export const agentFailure = (error: unknown, key?: AgentKey | null): string | null => {
  if (!(error instanceof RequestError)) {
    return null;
  }

  if (error.code === authRequired) {
    return key == null
      ? "The agent needs signing in: add an API key for it, or sign in to it once on its own."
      : `The agent couldn't sign in with “${key.name}”. Check that API key still works, or add it again.`;
  }

  const reason = reasonIn(error);

  return reason === ""
    ? "The agent hit an error it didn't explain."
    : `The agent hit an error: ${reason}`;
};
