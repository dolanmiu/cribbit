// @vitest-environment node
import { render } from "ink-testing-library";
import { describe, expect, it } from "vitest";

import type { StoredCritter } from "@punktown/crib";
import type { WorkState } from "@punktown/crib/agents";
import { sampleCrib, sampleRunner } from "@punktown/crib/testing/sampleCrib";

import type { Checkout } from "../home/checkout";
import type { TerminalStep } from "../terminalSession";
import { TerminalScreen } from "./TerminalScreen";

const checkout: Checkout = {
  path: "/work/burrow",
  home: "burrow-home",
  name: "burrow",
  species: "rabbit",
};
const account = { uid: "sam-uid", displayName: "Sam" };

const idle: WorkState = {
  agent: { kind: "chosen", label: "Claude", launch: ["claude-acp"] },
  task: null,
  activity: [],
  question: null,
  onBreak: null,
};

/** The sample crib with the checkout's critter in it, held by `holder`. */
const runningStep = (holder: string | null, critterHere = true, work = idle): TerminalStep => {
  const crib = sampleCrib();
  const burrow: StoredCritter = {
    ...crib.critters[0],
    id: checkout.home,
    name: "Bun",
    species: "rabbit",
    home: checkout.home,
    status: "complete",
    runner: holder,
  };

  return {
    kind: "running",
    account,
    checkout,
    runnerId: "me",
    crew: [{ critterId: checkout.home, work }],
    crib: {
      ...crib,
      runners: [
        sampleRunner({ id: "me", kind: "cli" }),
        sampleRunner({ id: "other", kind: "cli" }),
      ],
      critters: critterHere ? [...crib.critters, burrow] : crib.critters,
    },
  };
};

const frameOf = (step: TerminalStep): string =>
  render(<TerminalScreen step={step} />).lastFrame() ?? "";

describe("TerminalScreen", () => {
  it("shows the address to sign in at, in case the browser didn't open", () => {
    const frame = frameOf({ kind: "signingIn", url: "https://punktown.example/connect?port=1" });

    expect(frame).toContain("Sign in through your browser");
    expect(frame).toContain("https://punktown.example/connect?port=1");
  });

  it("sends someone with no town to the web app", () => {
    expect(frameOf({ kind: "noCrib", webUrl: "https://punktown.example" })).toContain(
      "https://punktown.example",
    );
  });

  it("asks which town to run, saying whose each is and how to choose", () => {
    const listing = { role: "player" as const, joinedAtMs: 1, ownerName: "Clover" };
    const frame = frameOf({
      kind: "whichCrib",
      choice: {
        kind: "unsure",
        named: null,
        cribs: [
          { ...listing, cribId: "mine", name: "Mossbell Meadow", role: "owner" },
          { ...listing, cribId: "clovers", name: "Thistle Hollow" },
        ],
      },
    });

    expect(frame).toContain("You're in more than one town.");
    expect(frame).toMatch(/Mossbell Meadow\s+yours/);
    expect(frame).toMatch(/Thistle Hollow\s+Clover's/);
    expect(frame).toContain('punktown --town "Mossbell Meadow"');
  });

  it("names towns that share a name by their ids", () => {
    const listing = { role: "player" as const, joinedAtMs: 1, ownerName: "Clover" };
    const frame = frameOf({
      kind: "whichCrib",
      choice: {
        kind: "unsure",
        named: "Mossbell Meadow",
        cribs: [
          { ...listing, cribId: "crib-a", name: "Mossbell Meadow" },
          { ...listing, cribId: "crib-b", name: "Mossbell Meadow", ownerName: "Sam" },
        ],
      },
    });

    expect(frame).toContain('More than one of your towns is called "Mossbell Meadow"');
    expect(frame).toMatch(/crib-a\s+Clover's/);
    expect(frame).toMatch(/crib-b\s+Sam's/);
    expect(frame).toContain('punktown --town "crib-a"');
  });

  it("shows the checkout's critter running here, with its needs", () => {
    const frame = frameOf(runningStep("me"));

    expect(frame).toContain("Signed in as Sam");
    expect(frame).toContain("Bun the rabbit lives in this checkout.");
    expect(frame).toContain("/work/burrow");
    expect(frame).toContain("Running here · Resting");
    expect(frame).toMatch(/Hunger\s+█+░*\s+\d+/);
    expect(frame).toContain("2 computers are running your town.");
  });

  it("says when another terminal in the checkout runs the critter, or none does yet", () => {
    expect(frameOf(runningStep("other"))).toContain("Running in another terminal in this checkout");
    expect(frameOf(runningStep(null))).toContain("Waiting to start");
    expect(frameOf(runningStep(null, false))).toContain("burrow is moving in…");
  });

  it("shows each of a crew's work, taking keys for one question at a time", () => {
    const step = runningStep("me") as Extract<TerminalStep, { kind: "running" }>;
    const asking = (action: string): WorkState => ({
      ...idle,
      task: { id: action, title: action },
      question: { action, detail: null, canOnce: true, canAlways: false },
    });
    const frame = frameOf({
      ...step,
      crew: [
        { critterId: checkout.home, work: asking("Edit README.md") },
        { critterId: `${checkout.home}-2`, work: asking("Run npm test") },
      ],
      crib: {
        ...step.crib,
        critters: [
          ...step.crib.critters,
          { ...step.crib.critters.at(-1)!, id: `${checkout.home}-2`, name: "Bun 2" },
        ],
      },
    });

    expect(frame).toContain("Bun · Agent: Claude");
    expect(frame).toContain("Bun 2 · Agent: Claude");
    expect(frame).toMatch(/Bun wants to: Edit README\.md[\s│]*\[y\] Allow/);
    expect(frame).toContain(
      "Bun 2 wants to: Run npm test (asks here next, or answer in the meadow)",
    );
  });

  it("says what went wrong", () => {
    expect(frameOf({ kind: "failed", message: "offline" })).toContain(
      "Something went wrong: offline",
    );
  });
});
