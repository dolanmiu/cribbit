import { knownAgents } from "../agents/knownAgents";
import type { AgentKey } from "./agentKeys";

/**
 * How an agent is given an API key so that it uses that key, whatever other
 * way in its person has set up: their own sign-in stays as it is, unused.
 */
export type TakesKey = {
  /** The environment variable the key itself goes in. */
  readonly variable: string;
  /** Variables left out, which the agent would use ahead of the key. */
  readonly without: readonly string[];
  /** Variables set besides, which have the agent use the key. */
  readonly sets: Readonly<Record<string, string>>;
  /**
   * For an agent that keeps how it signs in within a folder: the variable
   * that names the folder, so each key has one of its own, and the files that
   * have it use the key, by their paths in it.
   */
  readonly home: {
    readonly variable: string;
    readonly files: Readonly<Record<string, string>>;
  } | null;
  /** What it says of its spending, which a quota is kept in. */
  readonly countsIn: "USD" | "tokens";
};

/**
 * A key as whatever starts the agent is told of it: which one, and how the
 * agent takes it. The key itself is read only there, so it never passes
 * through the code that runs the task.
 */
export type KeyUse = Omit<TakesKey, "countsIn"> & { readonly id: string };

/** How `key` is to be used. Throws for an agent this version can't give one to. */
export const keyUseOf = ({ id, agent, name }: AgentKey): KeyUse => {
  const takes = knownAgents.find((known) => known.id === agent)?.takesKey ?? null;

  if (takes === null) {
    throw new Error(`“${name}” is for an agent this version of PunkTown can't give a key to.`);
  }

  const { variable, without, sets, home } = takes;

  return { id, variable, without, sets, home };
};
