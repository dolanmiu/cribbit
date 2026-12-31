// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { firestore, resetFirestore } from "@punktown/crib/testing/fakeFirestore";

import {
  account,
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

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(firestore.stampedAt + 1_000);
});

afterEach(async () => {
  await stopStarted();
  resetFirestore();
  vi.useRealTimers();
});

describe("a terminal whose critter's memory is in a filing cabinet", () => {
  it("moves it out, to be the critter's own, once it's running the critter", async () => {
    joinSampleCrib();

    const filed = `cribs/crib-1/sheets/memory-${checkout.home}`;

    firestore.docs.set(filed, {
      furnitureId: "cabinet",
      title: "Pip's memory",
      text: "The tests run with npm test.",
      keptIn: null,
      critterId: checkout.home,
      writtenBy: account.uid,
    });
    start(fakeServices(account).services);

    await vi.waitFor(() =>
      expect(firestore.docs.get(`cribs/crib-1/memories/${checkout.home}`)).toMatchObject({
        text: "The tests run with npm test.",
        writtenBy: account.uid,
      }),
    );
    expect(firestore.docs.has(filed)).toBe(false);
  });
});
