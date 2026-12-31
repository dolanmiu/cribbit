// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentOutcome, AgentTask } from "@punktown/crib/agents";
import { createTaskWrites } from "@punktown/crib/firestore";
import { db, firestore, resetFirestore } from "@punktown/crib/testing/fakeFirestore";

import {
  checkout,
  fakeServices,
  joinSampleCrib,
  start,
  stopStarted,
} from "./terminalSession.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("@punktown/crib/testing/fakeFirestore")).firestore.module,
);

// The fake server stamps every write at one moment, so the runner counts as
// beating only just after it.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(firestore.stampedAt + 1_000);
});

afterEach(async () => {
  await stopStarted();
  resetFirestore();
  vi.useRealTimers();
});

/** The checkout's critter's task, as the crib has it. */
const ownTask = () =>
  [...firestore.docs.entries()].find(
    ([path, task]) => path.startsWith("cribs/crib-1/tasks/") && task.critterId === checkout.home,
  )?.[1];

/** An agent that works until it's stopped. */
const workUntilStopped = () =>
  vi.fn(
    (_launch: readonly string[], task: AgentTask) =>
      new Promise<AgentOutcome>((resolve) =>
        task.signal.addEventListener("abort", () =>
          resolve({ ok: false, summary: "Stopped before it finished." }),
        ),
      ),
  );

describe("steering the work under way from the terminal", () => {
  it("tells the agent at work something, and stops it, as the meadow would", async () => {
    joinSampleCrib();
    const runAgent = workUntilStopped();
    const { steer, last } = start(
      fakeServices(undefined, {
        agent: { kind: "chosen", label: "Claude", launch: ["claude-acp"] },
        runAgent,
      }).services,
    );

    // Someone gives the critter a task in the meadow, once it's running here.
    await vi.waitFor(() => expect(last()?.kind).toBe("running"));
    expect(await steer(checkout.home, { kind: "stop" })).toBe("over");
    await createTaskWrites(db).queue("crib-1", {
      id: "fix",
      critterId: checkout.home,
      title: "Fix the flaky test",
      order: 1,
      createdBy: "sam-uid",
    });
    await vi.waitFor(() => expect(runAgent).toHaveBeenCalled());

    expect(await steer(checkout.home, { kind: "tell", text: "Use the v2 API." })).toBe("sent");
    await vi.waitFor(() => expect(JSON.stringify(last())).toContain("Told: Use the v2 API."));

    expect(await steer(checkout.home, { kind: "stop" })).toBe("sent");
    await vi.waitFor(() => expect(ownTask()).toMatchObject({ state: "failed" }));
    expect(ownTask()?.stop).toMatchObject({ by: "sam-uid" });
  });

  // The task is queued from inside the session's own crib handler, whose
  // write the crib hears again once the handler has returned.
  it("works on the task it was started with until it's stopped", async () => {
    joinSampleCrib();
    const runAgent = workUntilStopped();
    const { steer } = start(
      fakeServices(undefined, {
        queue: "Fix the flaky test",
        agent: { kind: "chosen", label: "Claude", launch: ["claude-acp"] },
        runAgent,
      }).services,
    );

    await vi.waitFor(() => expect(runAgent).toHaveBeenCalled());

    expect(runAgent.mock.calls[0][1].signal.aborted).toBe(false);
    expect(await steer(checkout.home, { kind: "stop" })).toBe("sent");
    await vi.waitFor(() => expect(ownTask()).toMatchObject({ state: "failed" }));
  });
});
