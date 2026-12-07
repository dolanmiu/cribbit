// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "@cribbit/crib/testing/fakeFirestore";
import { seedCrib } from "@cribbit/crib/testing/seedCrib";

import type { BrowserSignIn } from "./account/browserSignIn";
import type { TerminalAccounts } from "./account/terminalAccounts";
import type { Checkout } from "./home/checkout";
import { startTerminal, type TerminalServices, type TerminalStep } from "./terminalSession";

vi.mock(
  "firebase/firestore",
  async () => (await import("@cribbit/crib/testing/fakeFirestore")).firestore.module,
);

const account = { uid: "sam-uid", displayName: "Sam" };
const checkout: Checkout = {
  path: "/work/burrow",
  home: "burrow-home",
  name: "burrow",
  species: "rabbit",
};
const signInUrl = "https://cribbit.example/connect?port=5123&state=abc";
const running: (() => Promise<void>)[] = [];

function fakeServices(restored: typeof account | null = account) {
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
    webUrl: "https://cribbit.example",
    checkout,
    startSignIn: vi.fn(async () => signIn),
    openInBrowser: vi.fn(),
  };

  return { services, accounts, signIn };
}

/** Starts the terminal, remembering every step it reports. */
function start(services: TerminalServices) {
  const steps: TerminalStep[] = [];
  const stop = startTerminal(services, (step) => steps.push(step));

  running.push(stop);

  return { steps, stop, last: () => steps.at(-1) };
}

/** Lets every write and the reads they set off run. */
async function settle(): Promise<void> {
  for (let round = 0; round < 20; round += 1) {
    await new Promise((resolve) => setTimeout(resolve));
  }
}

/** Puts `account` in the sample crib, as an invite would. */
function joinSampleCrib(): void {
  seedCrib("crib-1");
  firestore.docs.set(`cribs/crib-1/members/${account.uid}`, { uid: account.uid, role: "member" });
}

// The fake server stamps every write at one moment, so the runner counts as
// beating only just after it.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(firestore.stampedAt + 1_000);
});

afterEach(async () => {
  await Promise.all(running.splice(0).map((stop) => stop()));
  resetFirestore();
  vi.useRealTimers();
});

describe("startTerminal", () => {
  it("signs in through the browser when no session was kept", async () => {
    const { services, accounts } = fakeServices(null);
    const { steps } = start(services);

    await settle();

    expect(steps.slice(0, 2)).toEqual([
      { kind: "starting" },
      { kind: "signingIn", url: signInUrl },
    ]);
    expect(services.openInBrowser).toHaveBeenCalledWith(signInUrl);
    expect(accounts.signInWithGoogle).toHaveBeenCalledWith("google-id-token");
  });

  it("sends someone with no crib yet to the web app to make one", async () => {
    const { services } = fakeServices();
    const { last } = start(services);

    await settle();

    expect(services.startSignIn).not.toHaveBeenCalled();
    expect(last()).toEqual({ kind: "noCrib", webUrl: "https://cribbit.example" });
  });

  it("moves the checkout's critter in and runs it, leaving the others to the browsers", async () => {
    joinSampleCrib();
    const { last } = start(fakeServices().services);

    await settle();
    const { runnerId } = last() as Extract<TerminalStep, { kind: "running" }>;

    expect(firestore.docs.get("cribs/crib-1/critters/burrow-home")).toMatchObject({
      name: "burrow",
      species: "rabbit",
      home: "burrow-home",
      status: "complete",
    });
    expect(firestore.docs.get(`cribs/crib-1/runners/${runnerId}`)).toMatchObject({
      kind: "cli",
      home: "burrow-home",
      uid: "sam-uid",
    });
    expect(firestore.docs.get("cribs/crib-1/leases/burrow-home")).toMatchObject({
      runner: runnerId,
    });
    expect(firestore.docs.has("cribs/crib-1/leases/pip")).toBe(false);
  });

  it("never moves a critter in twice, keeping a name someone gave it", async () => {
    joinSampleCrib();
    firestore.docs.set("cribs/crib-1/critters/burrow-home", {
      ...firestore.docs.get("cribs/crib-1/critters/pip"),
      name: "Bun",
      home: "burrow-home",
    });
    start(fakeServices().services);

    await settle();

    expect(firestore.docs.get("cribs/crib-1/critters/burrow-home")).toMatchObject({ name: "Bun" });
  });

  it("leaves the crib on stopping, handing the critter back at once", async () => {
    joinSampleCrib();
    const { stop, last } = start(fakeServices().services);

    await settle();
    const { runnerId } = last() as Extract<TerminalStep, { kind: "running" }>;
    await stop();

    expect(firestore.docs.has(`cribs/crib-1/runners/${runnerId}`)).toBe(false);
  });

  it("says what went wrong", async () => {
    const { services } = fakeServices();
    vi.mocked(services.accounts.restore).mockRejectedValueOnce(new Error("offline"));
    const { last } = start(services);

    await settle();

    expect(last()).toEqual({ kind: "failed", message: "offline" });
  });
});
