import { vi } from "vitest";

import { db, firestore } from "@punktown/crib/testing/fakeFirestore";
import { seedCrib, storedAt } from "@punktown/crib/testing/seedCrib";

import type { BrowserSignIn } from "./account/browserSignIn";
import type { TerminalAccounts } from "./account/terminalAccounts";
import type { Checkout } from "./home/checkout";
import type { TerminalServices } from "./terminalServices";
import { startTerminal, type TerminalSession, type TerminalStep } from "./terminalSession";

export const account = { uid: "sam-uid", displayName: "Sam" };
export const checkout: Checkout = {
  path: "/work/burrow",
  home: "burrow-home",
  name: "burrow",
  species: "rabbit",
};
export const signInUrl = "https://punktown.example/connect?port=5123&state=abc";
const running: TerminalSession[] = [];

/** Stops every terminal the last test started. */
export const stopStarted = async (): Promise<void> => {
  await Promise.all(running.splice(0).map((session) => session.stop()));
};

export const fakeServices = (
  restored: typeof account | null = account,
  extra: Partial<TerminalServices> = {},
) => {
  const accounts: TerminalAccounts = {
    restore: vi.fn(async () => restored),
    signInWithGoogle: vi.fn(async () => account),
  };
  const signIn: BrowserSignIn = {
    url: signInUrl,
    idToken: Promise.resolve("google-id-token"),
    close: vi.fn(),
  };
  const services: TerminalServices = {
    accounts,
    db,
    webUrl: "https://punktown.example",
    checkout,
    startSignIn: vi.fn(async () => signIn),
    openInBrowser: vi.fn(),
    agent: { kind: "none", reason: "No agent is set up to run tasks." },
    runAgent: vi.fn(),
    hostCribTools: async () => ({ servers: [], stop: async () => {} }),
    // Every plugin answers, and is passed on just as it is.
    readPlugins: async () => ({}),
    relayPlugins: async (plugins) => ({
      servers: plugins.map(({ server }) => server),
      problems: [],
      stop: async () => {},
    }),
    refresh: false,
    chats: false,
    chatFolder: "/tmp/chat",
    ...extra,
  };

  return { services, accounts, signIn };
};

/** Starts the terminal, remembering every step it reports. */
export const start = (services: TerminalServices) => {
  const steps: TerminalStep[] = [];
  const session = startTerminal(services, (step) => steps.push(step));

  running.push(session);

  return { steps, stop: session.stop, steer: session.steer, last: () => steps.at(-1) };
};

/** Lets every write and the reads they set off run. */
export const settle = async (): Promise<void> => {
  for (let round = 0; round < 20; round += 1) {
    await new Promise((resolve) => setTimeout(resolve));
  }
};

/** Puts `account` in a sample crib, as an invite would, joining it at `joinedMs`. */
export const joinSampleCrib = (cribId = "crib-1", joinedMs = 1_000): void => {
  seedCrib(cribId);
  firestore.docs.set(`cribs/${cribId}/members/${account.uid}`, {
    uid: account.uid,
    role: "player",
    displayName: account.displayName,
    joinedAt: storedAt(joinedMs),
  });
};
