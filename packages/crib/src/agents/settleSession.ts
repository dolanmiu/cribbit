import { type ClientContext, methods } from "@agentclientprotocol/sdk";

import type { OpenSession } from "./acpSessions";
import { littleThought } from "./littleThought";
import { lookingMode } from "./onlyLooking";
import type { Unanswered } from "./waitAtMost";

/** Why an agent isn't given its task: it never answered, or it couldn't be made to ask first. */
export type Unsettled = Unanswered | "wontAsk";

/**
 * Settles how a session just opened is to go, before its agent hears the
 * task: in the mode it must ask in, or in its own mode for changing nothing
 * where the task mustn't, and thinking only a little where the task isn't
 * worth more. An agent that must ask first and can't be made to is returned
 * as such, since it would act unasked. Any other that won't be told does the
 * task all the same, since what it asks to change is still refused; one that
 * doesn't answer at all is returned as unanswered.
 */
export const settleSession = async (
  connection: ClientContext,
  { sessionId, modes, configOptions }: OpenSession,
  wanted: {
    readonly asksIn: string | null;
    readonly changesNothing: boolean;
    readonly thinksLittle: boolean;
  },
  handshake: <T>(request: Promise<T>) => Promise<T | Unanswered>,
): Promise<Unsettled | null> => {
  const modeId = wanted.asksIn ?? (wanted.changesNothing ? lookingMode(modes) : null);
  const thought = wanted.thinksLittle ? littleThought(configOptions) : null;

  if (modeId !== null) {
    const switched = await handshake(
      connection.request(methods.agent.session.setMode, { sessionId, modeId }).catch(() => null),
    );

    if (typeof switched === "string") {
      return switched;
    }

    if (switched === null && wanted.asksIn !== null) {
      return "wontAsk";
    }
  }

  if (thought !== null) {
    const told = await handshake(
      connection
        .request(methods.agent.session.setConfigOption, { sessionId, ...thought })
        .catch(() => null),
    );

    if (typeof told === "string") {
      return told;
    }
  }

  return null;
};
