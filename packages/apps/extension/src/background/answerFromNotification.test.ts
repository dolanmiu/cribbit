import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "@punktown/crib/testing/fakeFirestore";
import { seedCrib } from "@punktown/crib/testing/seedCrib";

import { answerFromNotification } from "./answerFromNotification";

vi.mock(
  "firebase/firestore/lite",
  async () => (await import("@punktown/crib/testing/fakeFirestore")).firestore.module,
);

const clover = "cribs/crib-1/critters/clover";
const where = { cribId: "crib-1", critterId: "clover", questionId: "q1" };

/** Clover, with an agent behind it, asking to run the tests. */
const asking = (question: object = {}, home: string | null = "checkout") => {
  firestore.docs.set(clover, {
    ...firestore.docs.get(clover),
    home,
    question: {
      id: "q1",
      action: "Run npm test",
      detail: null,
      canOnce: true,
      canAlways: true,
      answer: null,
      ...question,
    },
  });
};

const answered = () =>
  (firestore.docs.get(clover) as { question: { answer: string | null } }).question.answer;

beforeEach(seedCrib);
afterEach(resetFirestore);

describe("answerFromNotification", () => {
  it("allows once or doesn't allow, by the button pressed", async () => {
    asking();
    await answerFromNotification(db as never, where, 0);
    expect(answered()).toBe("once");

    asking();
    await answerFromNotification(db as never, where, 1);
    expect(answered()).toBe("no");
  });

  it("offers only not allowing where the agent can't be allowed once", async () => {
    asking({ canOnce: false });
    await answerFromNotification(db as never, where, 1);
    expect(answered()).toBeNull();

    await answerFromNotification(db as never, where, 0);
    expect(answered()).toBe("no");
  });

  it("leaves a question answered already, or another since, or a sample critter's, as it is", async () => {
    asking({ answer: "always" });
    await answerFromNotification(db as never, where, 1);
    expect(answered()).toBe("always");

    asking({ id: "q2" });
    await answerFromNotification(db as never, where, 1);
    expect(answered()).toBeNull();

    asking({}, null);
    await answerFromNotification(db as never, where, 1);
    expect(answered()).toBeNull();
  });
});
