import { afterEach, describe, expect, it, vi } from "vitest";

import { acornSettings, type AgentQuestion } from "@punktown/models";

import { answerQuestion } from "./answerQuestion";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { seedCrib } from "./seedCrib.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const pipPath = "cribs/crib-1/critters/pip";
const purse = "cribs/crib-1/purses/main";
const asked: AgentQuestion = {
  id: "q1",
  action: "Run npm test",
  detail: null,
  canOnce: true,
  canAlways: false,
  answer: null,
};

/** Pip, asking `asked` from a checkout (`home`) or as one of the sample household (`null`). */
const pipAsks = (home: string | null): void => {
  seedCrib();
  firestore.docs.set(pipPath, { ...firestore.docs.get(pipPath), home, question: asked });
  firestore.docs.set("cribs/crib-1/tasks/tidy", {
    ...firestore.docs.get("cribs/crib-1/tasks/tidy"),
    state: "blocked",
  });
};

describe("answerQuestion", () => {
  it("answers the question asked, once, and never one asked before it", async () => {
    pipAsks("checkout");

    await answerQuestion(db, "crib-1", "pip", "an-earlier-one", "no", "clover-uid");
    expect(firestore.docs.get(pipPath)?.question).toEqual(asked);

    await answerQuestion(db, "crib-1", "pip", "q1", "once", "clover-uid");
    await answerQuestion(db, "crib-1", "pip", "q1", "no", "clover-uid");
    expect(firestore.docs.get(pipPath)?.question).toEqual({ ...asked, answer: "once" });
  });

  it("leaves a checkout critter's task to its own agent", async () => {
    pipAsks("checkout");

    await answerQuestion(db, "crib-1", "pip", "q1", "once", "clover-uid");

    expect(firestore.docs.get("cribs/crib-1/tasks/tidy")).toMatchObject({ state: "blocked" });
    expect(firestore.docs.get(purse)).toBeUndefined();
  });

  it.each([
    ["once", "done", acornSettings.starting + acornSettings.perTask, 1],
    ["no", "failed", acornSettings.starting, 0],
  ] as const)(
    "ends a sample critter's waiting task with the answer %s, since it has no agent",
    async (answer, state, acorns, done) => {
      pipAsks(null);

      await answerQuestion(db, "crib-1", "pip", "q1", answer, "clover-uid");

      expect(firestore.docs.get(pipPath)?.question).toEqual({ ...asked, answer });
      expect(firestore.docs.get("cribs/crib-1/tasks/tidy")).toMatchObject({
        state,
        updatedAt: { seconds: 5 },
      });
      // Work allowed is work done, and earns its acorns as a real agent's finished task would.
      expect(firestore.docs.get(purse)?.acorns ?? acornSettings.starting).toBe(acorns);
      // And counts towards the crib's treasures, so a new household finds its first by answering.
      expect(firestore.docs.get("cribs/crib-1/tallies/main")?.done ?? 0).toBe(done);
    },
  );
});
