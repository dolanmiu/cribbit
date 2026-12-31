// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentOutcome, AgentTask, Workplaces } from "@punktown/crib/agents";
import { createTaskWrites } from "@punktown/crib/firestore";
import { db, firestore, resetFirestore } from "@punktown/crib/testing/fakeFirestore";

import type { TerminalStep } from "./terminalSession";
import {
  account,
  checkout,
  fakeServices,
  joinSampleCrib,
  settle,
  start,
  stopStarted,
} from "./terminalSession.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("@punktown/crib/testing/fakeFirestore")).firestore.module,
);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(firestore.stampedAt + 1_000);
});

afterEach(async () => {
  await stopStarted();
  resetFirestore();
  vi.useRealTimers();
});

const crewmate = `${checkout.home}-2`;

/** A crew of two in the checkout, whose agents finish each task as soon as they start it. */
const startCrew = (queue?: string) => {
  const workplace = vi.fn<Workplaces>(async ({ id }) => ({
    cwd: `/worktrees/${id}`,
    brief: "You're in a worktree of your own.",
    leave: async () => "Its work is on the branch punktown/task.",
  }));
  const runAgent = vi.fn<(launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>>(
    async () => ({ ok: true, summary: "Done it." }),
  );
  const session = start(
    fakeServices(account, {
      crew: { size: 2, workplace },
      agent: { kind: "chosen", label: "Claude", launch: ["claude-acp"] },
      runAgent,
      queue,
    }).services,
  );

  return { ...session, workplace, runAgent };
};

describe("a terminal running a crew", () => {
  it("moves the whole crew in and runs every crewmate, with room for each", async () => {
    joinSampleCrib();
    const { last } = startCrew();

    await settle();
    const step = last() as Extract<TerminalStep, { kind: "running" }>;

    expect(firestore.docs.get(`cribs/crib-1/critters/${crewmate}`)).toMatchObject({
      name: "burrow 2",
      home: checkout.home,
    });
    expect(firestore.docs.get(`cribs/crib-1/runners/${step.runnerId}`)).toMatchObject({
      capacity: 2,
    });
    expect(firestore.docs.get(`cribs/crib-1/leases/${crewmate}`)).toMatchObject({
      runner: step.runnerId,
    });
    expect(step.crew.map(({ critterId }) => critterId)).toEqual([checkout.home, crewmate]);
  });

  it("gives a task to the least busy, and works a crewmate's apart from the checkout", async () => {
    joinSampleCrib();
    const { runAgent, workplace } = startCrew("Fix the flaky test");

    await vi.waitFor(() => expect(runAgent).toHaveBeenCalledOnce());
    expect(runAgent.mock.calls[0][1]).toMatchObject({
      prompt: expect.stringMatching(/^Fix the flaky test\n\n/),
      cwd: checkout.path,
    });

    await createTaskWrites(db).queue("crib-1", {
      id: "t2",
      critterId: crewmate,
      title: "Tidy the README",
      order: 0,
      createdBy: account.uid,
    });
    await vi.waitFor(() => expect(runAgent).toHaveBeenCalledTimes(2));
    await settle();

    expect(workplace).toHaveBeenCalledOnce();
    expect(runAgent.mock.calls[1][1]).toMatchObject({
      prompt: expect.stringMatching(/^You're in a worktree of your own\.\n\nTidy the README\n\n/),
      cwd: "/worktrees/t2",
    });
    expect(firestore.docs.get("cribs/crib-1/tasks/t2")).toMatchObject({
      state: "done",
      report: "Its work is on the branch punktown/task.\n\nDone it.",
    });
  });

  it("works the checkout's own pull requests apart too, leaving the person's checkout be", async () => {
    joinSampleCrib();
    const { runAgent, workplace } = startCrew();

    await settle();
    await createTaskWrites(db).queue("crib-1", {
      id: "t3",
      critterId: checkout.home,
      title: "Tidy the README",
      order: 0,
      createdBy: account.uid,
      pullRequest: true,
    });
    await vi.waitFor(() => expect(runAgent).toHaveBeenCalledOnce());

    expect(workplace).toHaveBeenCalledWith(
      expect.objectContaining({ id: "t3", pullRequest: true }),
    );
    expect(runAgent.mock.calls[0][1]).toMatchObject({ cwd: "/worktrees/t3" });
  });
});
