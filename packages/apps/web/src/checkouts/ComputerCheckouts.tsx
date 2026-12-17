import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";

import { checkoutCritter } from "@cribbit/crib";
import { type AgentChoice, knownAgents, type WorkState } from "@cribbit/crib/agents";

import type { Account } from "../account/account";
import type { CribSnapshot, CribStore } from "../crib/cribSnapshot";
import { type AddedCheckout, type Checkouts, CheckoutsContext } from "./CheckoutsContext";
import {
  rememberAgent,
  rememberCheckouts,
  rememberedAgent,
  rememberedCheckouts,
} from "./rememberedCheckouts";
import type { ThisComputer } from "./thisComputer";
import {
  type CheckoutRunnerOptions,
  type HereCheckout,
  useCheckoutRunner,
} from "./useCheckoutRunner";

/** One checkout's runner, which draws nothing. */
const CheckoutRunner = (options: CheckoutRunnerOptions) => {
  useCheckoutRunner(options);

  return null;
};

type ComputerCheckoutsProps = {
  readonly computer: ThisComputer;
  readonly cribs: CribStore;
  readonly crib: CribSnapshot;
  readonly account: Account;
  readonly children: ReactNode;
};

/**
 * Runs the critters of the checkouts this person added on this computer, for
 * as long as the crib is open here, and hands the list to the Crib page to
 * show and change. The folders are remembered on this computer for each crib,
 * so the same checkouts run the next time it opens.
 */
export const ComputerCheckouts = ({
  computer,
  cribs,
  crib,
  account,
  children,
}: ComputerCheckoutsProps) => {
  const { cribId } = crib;
  const { uid } = account;
  const [paths, setPaths] = useState(() => rememberedCheckouts(uid, cribId));
  const [machine, setMachine] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [list, setList] = useState<readonly HereCheckout[]>([]);
  const [work, setWork] = useState<Readonly<Record<string, WorkState>>>({});
  const [agent, setAgent] = useState(rememberedAgent);
  const [atOnce, setAtOnce] = useState<number | null | undefined>(undefined);
  const choice = useMemo(
    (): AgentChoice => ({ kind: "chosen", label: agent.label, launch: agent.launch }),
    [agent],
  );

  useEffect(() => {
    let current = true;

    computer.machineId().then(
      (id) => current && setMachine(id),
      () => current && setProblem("This computer's id couldn't be read, so no checkout can run."),
    );
    // Unread, the limit isn't offered, rather than shown as something it may not be.
    computer.agentsAtOnce().then(
      (most) => current && setAtOnce(most),
      () => {},
    );

    return () => {
      current = false;
    };
  }, [computer]);

  useEffect(() => {
    rememberCheckouts(uid, cribId, paths);
  }, [uid, cribId, paths]);

  // Working a home out takes a moment; a checkout already running keeps its
  // own, so adding another never restarts the rest.
  useEffect(() => {
    if (machine === null) {
      return;
    }

    let current = true;

    Promise.all(
      paths.map(async (path): Promise<HereCheckout> => ({
        path,
        ...(await checkoutCritter(machine, path)),
      })),
    ).then((found) => {
      if (current) {
        setList((before) =>
          found.map((each) => before.find(({ path }) => path === each.path) ?? each),
        );
      }
    });

    return () => {
      current = false;
    };
  }, [machine, paths]);

  const add = useCallback(async (): Promise<AddedCheckout> => {
    const path = await computer.chooseCheckout();

    if (path === null) {
      return "cancelled";
    }

    if (paths.includes(path)) {
      return "already";
    }

    setPaths([...paths, path]);

    return "added";
  }, [computer, paths]);

  const limitAgents = useCallback(
    async (most: number | null): Promise<void> => {
      await computer.setAgentsAtOnce(most);
      setAtOnce(most);
    },
    [computer],
  );

  const value = useMemo(
    (): Checkouts => ({
      list,
      work,
      problem,
      agent,
      chooseAgent: (id) => {
        const chosen = knownAgents.find((each) => each.id === id);

        if (chosen !== undefined) {
          rememberAgent(id);
          setAgent(chosen);
        }
      },
      add,
      remove: (path) => setPaths((before) => before.filter((each) => each !== path)),
      atOnce,
      limitAgents,
    }),
    [list, work, problem, agent, add, atOnce, limitAgents],
  );

  return (
    <CheckoutsContext value={value}>
      {list.map((checkout) => (
        <CheckoutRunner
          account={account}
          agent={choice}
          checkout={checkout}
          crib={crib}
          chatFolder={computer.chatFolder}
          cribs={cribs}
          machine={computer.machine}
          hostCribTools={computer.hostCribTools}
          worktreesFolder={computer.worktreesFolder}
          key={checkout.home}
          onWork={(state) => setWork((before) => ({ ...before, [checkout.home]: state }))}
          runAgent={computer.runAgent}
          turns={computer.turns}
        />
      ))}
      {children}
    </CheckoutsContext>
  );
};
