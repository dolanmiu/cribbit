import type { AgentOutcome, AgentTask } from "../agents/agentTask";
import { agentStartedBy } from "../agents/knownAgents";
import { spentSince } from "../runner/spend";
import type { CallKind, SpendLedger } from "./ledger";

/** Runs a task with the agent `launch` starts, as every runner does it. */
export type RunAgent = (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;

/** Whose calls a meter counts, and where it writes them. */
export type MeterOptions = {
  readonly ledger: Pick<SpendLedger, "add">;
  readonly cribId: string;
  readonly critterId: string;
  /** The critter's name, as it now stands. */
  readonly critter: () => string;
  /** Hears why a call couldn't be written down, which never stops the work. */
  readonly onProblem: (error: unknown) => void;
};

/**
 * Meters `runAgent` for a critter's calls of one kind, so everything its
 * agent does is counted, not only its tasks. A call is written down before
 * its outcome is handed on, so a runner stopping right after still counts
 * it. One that ended without saying what it cost, such as an agent that
 * crashed, is written down too, as a call whose cost nobody knows.
 */
export const metered = (
  runAgent: RunAgent,
  kind: CallKind,
  { ledger, cribId, critterId, critter, onProblem }: MeterOptions,
): RunAgent => {
  return async (launch, task) => {
    const startedMs = Date.now();
    const outcome = await runAgent(launch, task);

    await ledger
      .add({
        atMs: Date.now(),
        cribId,
        critterId,
        critter: critter(),
        agent: agentStartedBy(launch)?.id ?? null,
        kind,
        key: task.key == null ? null : { id: task.key.id, name: task.key.name },
        spent: spentSince(startedMs, outcome.spent),
      })
      .catch(onProblem);

    return outcome;
  };
};
