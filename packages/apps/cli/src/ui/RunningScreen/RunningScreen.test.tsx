// @vitest-environment node
import { render } from "ink-testing-library";
import { describe, expect, it, vi } from "vitest";

import type { WorkState } from "@punktown/crib/agents";
import { sampleCrib, sampleRunner } from "@punktown/crib/testing/sampleCrib";
import { olderTaskDefaults } from "@punktown/models";

import type { Steered, Steering, TerminalStep } from "../../terminalSession";
import { TerminalScreen } from "../TerminalScreen";

const working = (title: string): WorkState => ({
  agent: { kind: "chosen", label: "Claude", launch: ["claude-acp"] },
  task: { id: `task-${title}`, title },
  activity: [],
  question: null,
  onBreak: null,
});

/** A crew whose crewmates are the sample crib's first critters, each at `works`. */
const runningStep = (...works: WorkState[]): TerminalStep => {
  const crib = sampleCrib();

  return {
    kind: "running",
    account: { uid: "sam-uid", displayName: "Sam" },
    checkout: {
      path: "/work/burrow",
      home: crib.critters[0].id,
      name: "burrow",
      species: "rabbit",
    },
    runnerId: "me",
    crew: works.map((work, index) => ({ critterId: crib.critters[index].id, work })),
    crib: { ...crib, runners: [sampleRunner({ id: "me", kind: "cli" })] },
  };
};

const [pip, clover] = sampleCrib().critters;

const screen = (step: TerminalStep, steered: Steered = "sent") => {
  const onSteer = vi.fn<(critterId: string, steering: Steering) => Promise<Steered>>(
    async () => steered,
  );
  const onAnswer = vi.fn();
  const view = render(<TerminalScreen onAnswer={onAnswer} onSteer={onSteer} step={step} />);

  return { ...view, onSteer, onAnswer };
};

/** Lets Ink take in each keypress, one at a time. */
const press = async (stdin: { write: (data: string) => void }, ...keys: string[]) => {
  for (const key of keys) {
    await new Promise((resolve) => setTimeout(resolve, 20));
    stdin.write(key);
  }

  await new Promise((resolve) => setTimeout(resolve, 20));
};

const enter = "\r";
const escape = "\u001B";
const tab = "\t";

describe("steering the work under way from the terminal", () => {
  it("tells the agent at work something, typed out, and says it's on its way", async () => {
    const { stdin, lastFrame, onSteer } = screen(runningStep(working("Fix the clock")));

    expect(lastFrame()).toContain(`[t] Tell ${pip.name} something`);
    await press(stdin, "t", "Use the ", "v2 API", "x", "\u007F", enter);

    await vi.waitFor(() =>
      expect(lastFrame()).toContain(`Your message is on its way to ${pip.name}.`),
    );
    expect(onSteer).toHaveBeenCalledExactlyOnceWith(pip.id, {
      kind: "tell",
      text: "Use the v2 API",
    });
  });

  it("never answers a question with what's typed into a message", async () => {
    const asking: WorkState = {
      ...working("Fix the clock"),
      question: { action: "Run npm test", detail: null, canOnce: true, canAlways: true },
    };
    const { stdin, lastFrame, onSteer, onAnswer } = screen(runningStep(asking));

    await press(stdin, "t", "y", "a", "n");

    await vi.waitFor(() => expect(lastFrame()).toContain(`Tell ${pip.name}: yan`));
    expect(onAnswer).not.toHaveBeenCalled();

    await press(stdin, escape, "y");

    await vi.waitFor(() => expect(onAnswer).toHaveBeenCalledExactlyOnceWith(pip.id, "once"));
    expect(onSteer).not.toHaveBeenCalled();
  });

  it("stops a task only once the stop is confirmed", async () => {
    const { stdin, lastFrame, onSteer } = screen(runningStep(working("Fix the clock")));

    await press(stdin, "s");
    await vi.waitFor(() =>
      expect(lastFrame()).toContain(`Stop ${pip.name}'s task, "Fix the clock"?`),
    );

    await press(stdin, "x");
    expect(onSteer).not.toHaveBeenCalled();

    await press(stdin, "s", "s");
    await vi.waitFor(() => expect(lastFrame()).toContain(`Asked ${pip.name} to stop.`));
    expect(onSteer).toHaveBeenCalledExactlyOnceWith(pip.id, { kind: "stop" });
  });

  it("moves to the next crewmate at work with Tab", async () => {
    const { stdin, lastFrame, onSteer } = screen(
      runningStep(working("Fix the clock"), working("Water the plants")),
    );

    expect(lastFrame()).toContain("[tab] Next critter");
    await press(stdin, tab, "t", "Mind the ferns", enter);

    await vi.waitFor(() =>
      expect(onSteer).toHaveBeenCalledExactlyOnceWith(clover.id, {
        kind: "tell",
        text: "Mind the ferns",
      }),
    );
  });

  it("says when a message couldn't be left, as one the agent hasn't heard still waits", async () => {
    const { stdin, lastFrame } = screen(runningStep(working("Fix the clock")), "busy");

    await press(stdin, "t", "And the tests", enter);

    await vi.waitFor(() =>
      expect(lastFrame()).toContain(
        `${pip.name} hasn't heard your last message yet, or its task has just ended.`,
      ),
    );
  });

  it("offers no steering with nobody at work, and sends no empty message", async () => {
    const idle: WorkState = { ...working("x"), task: null };
    const { stdin, lastFrame, onSteer } = screen(runningStep(idle));

    expect(lastFrame()).not.toContain("[t] Tell");
    await press(stdin, "t", "s", "s");

    const busy = screen(runningStep(working("Fix the clock")));

    await press(busy.stdin, "t", "  ", enter);

    // Enter on nothing but spaces closes the message, sending nothing.
    await vi.waitFor(() => expect(busy.lastFrame()).toContain(`[t] Tell ${pip.name} something`));
    expect(onSteer).not.toHaveBeenCalled();
    expect(busy.onSteer).not.toHaveBeenCalled();
  });
});

describe("a job shared out among a critter's team", () => {
  const job = {
    ...olderTaskDefaults,
    id: "job",
    critterId: pip.id,
    title: "Sort the bills out",
    state: "queued",
    order: 90,
    updatedAtMs: 0,
    session: { id: "session-1", agent: "claude-acp" },
  } as const;
  const part = {
    ...job,
    id: "part",
    critterId: clover.id,
    title: "Read the meter",
    session: null,
    queuedBy: pip.id,
    partOf: "job",
  } as const;

  it("says who it waits for, rather than that there's nothing to do", () => {
    const resting: WorkState = { ...working("rest"), task: null };
    const step = runningStep(resting) as Extract<TerminalStep, { kind: "running" }>;
    const { lastFrame } = screen({ ...step, crib: { ...step.crib, tasks: [job, part] } });

    expect(lastFrame()).toContain(`Shared out: Sort the bills out, waiting for ${clover.name}`);
    expect(lastFrame()).not.toContain("No task right now");
    expect(lastFrame()).not.toContain("more task");
  });
});
