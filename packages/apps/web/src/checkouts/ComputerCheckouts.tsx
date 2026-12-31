import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";

import { checkoutCritter } from "@punktown/crib";
import { type AgentChoice, knownAgents, type WorkState } from "@punktown/crib/agents";
import { keyRing } from "@punktown/crib/keys";

import type { Account } from "../account/account";
import type { CribSnapshot } from "../crib/cribSnapshot";
import type { CribStore } from "../crib/cribStore";
import { type AddedCheckout, type Checkouts, CheckoutsContext } from "./CheckoutsContext";
import {
  rememberAgent,
  rememberBeyondTasks,
  rememberCheckouts,
  rememberedAgent,
  rememberedBeyondTasks,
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
  const [kept, setKept] = useState(() => rememberedCheckouts(uid, cribId));
  const [machine, setMachine] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [list, setList] = useState<readonly HereCheckout[]>([]);
  const [work, setWork] = useState<Readonly<Record<string, WorkState>>>({});
  const [agent, setAgent] = useState(rememberedAgent);
  const [atOnce, setAtOnce] = useState<number | null | undefined>(undefined);
  const [beyondTasks, setBeyondTasks] = useState(rememberedBeyondTasks);
  const choice = useMemo(
    (): AgentChoice => ({ kind: "chosen", label: agent.label, launch: agent.launch }),
    [agent],
  );

  const keys = useMemo(() => keyRing(computer.keys, computer.spending), [computer]);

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
    rememberCheckouts(uid, cribId, kept);
  }, [uid, cribId, kept]);

  // Working a home out takes a moment; a checkout already running keeps its
  // own, so adding another, or changing another's crew, never restarts the rest.
  useEffect(() => {
    if (machine === null) {
      return;
    }

    let current = true;

    Promise.all(
      kept.map(async ({ path, crew }): Promise<HereCheckout> => ({
        path,
        crew,
        ...(await checkoutCritter(machine, path)),
      })),
    ).then((found) => {
      if (current) {
        setList((before) =>
          found.map(
            (each) =>
              before.find(({ path, crew }) => path === each.path && crew === each.crew) ?? each,
          ),
        );
      }
    });

    return () => {
      current = false;
    };
  }, [machine, kept]);

  const add = useCallback(async (): Promise<AddedCheckout> => {
    const path = await computer.chooseCheckout();

    if (path === null) {
      return "cancelled";
    }

    if (kept.some((each) => each.path === path)) {
      return "already";
    }

    setKept([...kept, { path, crew: 1 }]);

    return "added";
  }, [computer, kept]);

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
      remove: (path) => setKept((before) => before.filter((each) => each.path !== path)),
      setCrew: (path, crew) =>
        setKept((before) => before.map((each) => (each.path === path ? { path, crew } : each))),
      atOnce,
      limitAgents,
      beyondTasks,
      setBeyondTasks: (beyond) => {
        rememberBeyondTasks(beyond);
        setBeyondTasks(beyond);
      },
      keys: computer.keys,
      spending: computer.spending,
      plugins: computer.pluginSignIns,
    }),
    [list, work, problem, agent, add, atOnce, limitAgents, beyondTasks],
  );

  return (
    <CheckoutsContext value={value}>
      {list.map((checkout) => (
        <CheckoutRunner
          account={account}
          agent={choice}
          beyondTasks={beyondTasks}
          checkout={checkout}
          crib={crib}
          chatFolder={computer.chatFolder}
          cribs={cribs}
          machine={computer.machine}
          hostCribTools={computer.hostCribTools}
          readPlugins={computer.readPlugins}
          relayPlugins={computer.relayPlugins}
          signIntoPlugins={computer.signIntoPlugins}
          worktreesFolder={computer.worktreesFolder}
          key={checkout.home}
          onWork={(critterId, state) => setWork((before) => ({ ...before, [critterId]: state }))}
          runAgent={computer.runAgent}
          keys={keys}
          spending={computer.spending}
          turns={computer.turns}
        />
      ))}
      {children}
    </CheckoutsContext>
  );
};
