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

describe("a terminal whose critter built a view", () => {
  it("reads it from the crib's plugins for everyone, without starting an agent", async () => {
    joinSampleCrib();
    firestore.docs.set("cribs/crib-1/views/letterbox-1", {
      recipe: JSON.stringify({
        title: "The post",
        everyMinutes: 15,
        sources: { post: { plugin: "Post", tool: "list_post" } },
        blocks: [{ kind: "list", data: `{ "items": post.{ "title": subject } }` }],
      }),
      asked: "What's in the post",
      critterId: checkout.home,
      builtBy: account.uid,
      builtAt: { toMillis: () => firestore.stampedAt },
    });

    const readPlugins = vi.fn(async () => ({ post: [{ subject: "Gas bill" }] }));
    const { services } = fakeServices(account, { readPlugins });

    start(services);

    await vi.waitFor(() =>
      expect(firestore.docs.get("cribs/crib-1/viewReadings/letterbox-1")).toMatchObject({
        blocks: expect.stringContaining("Gas bill"),
        trouble: null,
        readBy: account.uid,
      }),
    );
    expect(services.runAgent).not.toHaveBeenCalled();
  });
});
