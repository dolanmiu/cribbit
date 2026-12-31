import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, useState } from "react";
import { vi } from "vitest";

import type { AgentTurns, Machine } from "@punktown/crib/agents";
import type { AgentKey, KeyStore } from "@punktown/crib/keys";
import type { SpendEntry, SpendLedger } from "@punktown/crib/spending";

import { pip } from "../account/fakeAccounts.test-utils";
import type { CribSnapshot } from "../crib/cribSnapshot";
import type { CribStore } from "../crib/cribStore";
import { createFakeCribs } from "../crib/fakeCribs.test-utils";
import { whereCrittersRun } from "../crib/runner/whereCrittersRun";
import { sampleCrib, sampleRunner } from "../crib/sampleCrib.test-utils";
import { HereCheckouts } from "../LifeHud/OptionsDialog/CribPanel/HereCheckouts/HereCheckouts";
import { ComputerCheckouts } from "./ComputerCheckouts";
import type { PluginSignInsHere, ThisComputer } from "./thisComputer";

export const burrow = "/Users/pip/git/burrow";

/** Where this computer keeps its checkouts' worktrees. */
export const worktreesFolder = "/home/pip/.config/punktown/worktrees";

/** The folder this computer's agents chat from. */
export const chatFolder = "/home/pip/.config/punktown/chat";

/** How an agent reaches the crib's tools, as this computer hosts them. */
export const bridge = { name: "punktown", command: "/usr/local/bin/node", args: [], env: [] };

/** How a turn to run an agent is given back, once its task ends. */
export const giveBack = vi.fn();

/** Keys kept as a computer keeps them, `held` to begin with. */
export const fakeKeys = (held: readonly AgentKey[] = []) => {
  let kept = held;

  return {
    list: vi.fn<KeyStore["list"]>(async () => kept),
    save: vi.fn<KeyStore["save"]>(async (keys) => {
      kept = keys;
    }),
  };
};

/** A computer whose folder picker hands over `folders` in turn, then nothing. */
export const fakeComputer = (folders: string[] = [burrow]) => {
  return {
    machineId: vi.fn(async () => "machine-a"),
    chooseCheckout: vi.fn(async () => folders.shift() ?? null),
    runAgent: vi.fn<ThisComputer["runAgent"]>(async () => ({ ok: true, summary: "Fixed it." })),
    hostCribTools: vi.fn<ThisComputer["hostCribTools"]>(async () => ({
      servers: [bridge],
      stop: async () => {},
    })),
    // Every plugin is handed over as it is, signed in to or needing none.
    signIntoPlugins: vi.fn<ThisComputer["signIntoPlugins"]>(async (servers) => ({
      servers: [...servers],
      needSignIn: [],
    })),
    // Each plugin answers, and is passed on just as it is.
    readPlugins: vi.fn<ThisComputer["readPlugins"]>(async () => ({})),
    relayPlugins: vi.fn<ThisComputer["relayPlugins"]>(async (plugins) => ({
      servers: plugins.map(({ server }) => server),
      problems: [],
      stop: async () => {},
    })),
    pluginSignIns: {
      standing: vi.fn<PluginSignInsHere["standing"]>(async () => "needsSignIn"),
      signIn: vi.fn<PluginSignInsHere["signIn"]>(async () => {}),
      signOut: vi.fn<PluginSignInsHere["signOut"]>(async () => {}),
    },
    machine: {
      // Each checkout is a folder git doesn't know, unless a test says otherwise.
      git: vi.fn<Machine["git"]>(async () => {
        throw new Error("fatal: not a git repository");
      }),
      gh: vi.fn<Machine["gh"]>(async () => ""),
      exists: vi.fn<Machine["exists"]>(async () => false),
      readText: vi.fn<Machine["readText"]>(async () => null),
      copy: vi.fn<Machine["copy"]>(async () => {}),
      unchanged: vi.fn<Machine["unchanged"]>(async () => true),
      remove: vi.fn<Machine["remove"]>(async () => {}),
      run: vi.fn<Machine["run"]>(async () => ({ ended: "exited", code: 0, output: "" })),
    },
    worktreesFolder: vi.fn(async (home: string) => `${worktreesFolder}/${home}`),
    chatFolder: vi.fn(async () => chatFolder),
    turns: { take: vi.fn<AgentTurns["take"]>(async () => giveBack) },
    keys: fakeKeys(),
    spending: {
      add: vi.fn<SpendLedger["add"]>(async () => {}),
      read: vi.fn<SpendLedger["read"]>(async (): Promise<SpendEntry[]> => []),
    },
    agentsAtOnce: vi.fn(async (): Promise<number | null> => 4),
    setAgentsAtOnce: vi.fn<ThisComputer["setAgentsAtOnce"]>(async () => {}),
  } satisfies ThisComputer;
};

/** The crib as the meadow follows it, with the Crib page's checkouts open over it. */
const Watching = ({ cribs, computer }: { cribs: CribStore; computer: ThisComputer }) => {
  const [crib, setCrib] = useState<CribSnapshot | null>(null);

  useEffect(() => cribs.watch("crib-1", setCrib, () => {}), [cribs]);

  return (
    crib && (
      <ComputerCheckouts account={pip} computer={computer} crib={crib} cribs={cribs}>
        <HereCheckouts places={whereCrittersRun(crib, pip.uid, Date.now())} />
      </ComputerCheckouts>
    )
  );
};

export const renderCheckouts = (computer = fakeComputer()) => {
  const fake = createFakeCribs(sampleCrib());
  const view = render(<Watching computer={computer} cribs={fake.cribs} />);

  return { ...fake, ...view, computer, user: userEvent.setup() };
};

type FakeCribs = ReturnType<typeof createFakeCribs>["cribs"];

/** The desktop runner this computer started last for the checkout with `home`. */
export const desktopRunner = (cribs: FakeCribs, home: string) => {
  const call = [...cribs.perform.mock.calls]
    .reverse()
    .find(([, runner]) => runner.kind === "desktop" && runner.home === home);

  return call?.[1];
};

/**
 * The sample crib with the checkout's critter, `burrow`, moved in, done with
 * its work and held by this computer's runner for it, and whatever `more` adds.
 */
export const holding = (
  cribs: FakeCribs,
  home: string,
  more: (crib: CribSnapshot) => Partial<CribSnapshot> = () => ({}),
): CribSnapshot => {
  const runnerId = desktopRunner(cribs, home)?.id ?? "";
  const crib = sampleCrib();
  const movedIn = sampleCrib().critters[0];
  const held: CribSnapshot = {
    ...crib,
    runners: [sampleRunner({ id: runnerId, kind: "desktop", home, capacity: 1 })],
    critters: [
      ...crib.critters,
      { ...movedIn, id: home, name: "burrow", home, status: "complete", runner: runnerId },
    ],
  };

  return { ...held, ...more(held) };
};
