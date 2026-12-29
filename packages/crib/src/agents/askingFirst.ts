import type { RunAgent } from "../spending/metered";
import { agentStartedBy } from "./knownAgents";

/**
 * Has every call of `runAgent` work in the mode where its agent asks before
 * it changes anything, for one that would otherwise decide for itself: the
 * household is promised it's asked. An agent of the person's own is left as
 * they set it up.
 */
export const askingFirst = (runAgent: RunAgent): RunAgent => {
  return (launch, task) =>
    runAgent(launch, { ...task, asksIn: agentStartedBy(launch)?.asksIn ?? null });
};
