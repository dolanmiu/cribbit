import {
  type AgentsSettings,
  readAgentsSettings,
  saveAgentsSettings,
  turnsHeld,
} from "./agentTurns";

/** What `punktown agents` reaches outside itself, so tests can stand in for each. */
export type AgentsCommandServices = {
  /** This computer's agents settings file. */
  readonly file: string;
  /** Where the runners on this computer keep their turns. */
  readonly folder: string;
  readonly isAlive?: (pid: number) => boolean;
  readonly print: (line: string) => void;
};

const limitLine = ({ atOnce }: AgentsSettings): string =>
  atOnce === null
    ? "Any number of agents work at once on this computer."
    : `At most ${atOnce} ${atOnce === 1 ? "agent works" : "agents work"} at once on this computer.`;

const atWorkLine = (count: number): string =>
  count === 1 ? "1 is at work now." : `${count} are at work now.`;

/**
 * `punktown agents`: how many agents may work at once on this computer, and
 * how many are, or setting how many may (`atOnce`). The limit holds for every
 * runner on the computer from its next task, without restarting any.
 */
export const runAgentsCommand = async (
  { atOnce }: { readonly atOnce?: number | null },
  { file, folder, isAlive, print }: AgentsCommandServices,
): Promise<number> => {
  if (atOnce !== undefined) {
    await saveAgentsSettings(file, { atOnce });
  }

  const settings = await readAgentsSettings(file);

  print(`${limitLine(settings)} ${atWorkLine((await turnsHeld(folder, isAlive)).length)}`);
  return 0;
};
