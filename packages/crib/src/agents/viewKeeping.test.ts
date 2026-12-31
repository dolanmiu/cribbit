// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { viewSettings } from "@punktown/models";

import { db, firestore, resetFirestore } from "../firestore/fakeFirestore.test-utils";
import { createFurnishingsStore } from "../firestore/furnitureStore";
import { createTaskWrites } from "../firestore/taskWrites";
import { createViewStore } from "../firestore/viewStore";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import type { SourceAnswers } from "../views/readView";
import { SourceTrouble } from "../views/sourceTrouble";
import { type ViewDraft, viewSpec } from "../views/viewSpec";
import { startViewKeeping } from "./viewKeeping";

// Loaded ahead, since the real time that takes would pass while the fake clock stands still.
import "../views/storedText";
import "../views/takeReading";

vi.mock(
  "firebase/firestore",
  async () => (await import("../firestore/fakeFirestore.test-utils")).firestore.module,
);

/** When the fake server stamps everything, which the runner's clock agrees with. */
const start = firestore.stampedAt;
const minute = 60_000;

const recipe = (draft: Partial<ViewDraft> = {}) =>
  JSON.stringify(
    viewSpec.parse({
      title: "The post",
      everyMinutes: 15,
      sources: { post: { plugin: "Post", tool: "list_post" } },
      glance: { hook: "unread", data: "$count(post)" },
      blocks: [{ kind: "list", data: `{ "items": post.{ "title": subject } }` }],
      ...draft,
    }),
  );

const view = {
  furnitureId: "letterbox-1",
  recipe: recipe(),
  asked: "What's in the post",
  critterId: "bramble",
};

/** The sample crib with a letterbox, and this terminal holding Bramble unless told otherwise. */
const cribWith = (runner = "runner-1", tasks: readonly QueuedTask[] = []): RunningCrib => {
  const crib = sampleCrib();

  return {
    ...crib,
    tasks,
    furniture: [{ id: "letterbox-1", kind: "letterbox", at: { x: 0, z: 0 }, rotation: 0 }],
    runners: [sampleRunner({ id: "runner-1", kind: "cli", home: "bramble-home" })],
    critters: crib.critters.map((critter) =>
      critter.id === "bramble" ? { ...critter, home: "bramble-home", runner } : critter,
    ),
  };
};

const store = createViewStore(db);
const reading = () => store.readReading("crib-1", "letterbox-1");
const hook = () => firestore.docs.get("cribs/crib-1/hooks/letterbox-1_unread");
const queued = (): Record<string, unknown>[] =>
  [...firestore.docs]
    .filter(([path]) => path.startsWith("cribs/crib-1/tasks/"))
    .map(([, task]) => task);

const running: ReturnType<typeof startViewKeeping>[] = [];

/** Bramble keeping its views, whose service answers whatever `service.answers` gives. */
const keep = (crib = cribWith()) => {
  const service = {
    answers: vi.fn<(older?: string) => Promise<SourceAnswers>>(async () => ({
      post: [{ subject: "Bill" }],
    })),
  };
  const notes: string[] = [];
  const keeping = startViewKeeping({
    cribId: "crib-1",
    critterId: "bramble",
    uid: "uid-1",
    runnerId: "runner-1",
    views: store,
    setHook: createFurnishingsStore(db).setHook,
    queue: createTaskWrites(db).queue,
    readSources: (_spec, older) => service.answers(older),
    onNote: (line) => notes.push(line),
  });

  running.push(keeping);
  keeping.look(crib);

  return { service, notes, keeping };
};

const pass = (minutes: number) => vi.advanceTimersByTimeAsync(minutes * minute);

/** Puts the clock on without playing every tick between, which takes real seconds over a day. */
const skip = (minutes: number) => vi.setSystemTime(Date.now() + minutes * minute);

beforeEach(async () => {
  vi.useFakeTimers({ now: start });
  await store.show("crib-1", "uid-1", view, "[]");
});

afterEach(() => {
  running.splice(0).forEach(({ stop }) => stop());
  resetFirestore();
  vi.useRealTimers();
});

describe("startViewKeeping", () => {
  it("reads a view again only when it's due, and shows its piece what's new at a glance", async () => {
    const { service } = keep();

    await pass(14);
    expect(service.answers).not.toHaveBeenCalled();

    await pass(1.5);
    expect(service.answers).toHaveBeenCalledTimes(1);
    await expect(reading()).resolves.toMatchObject({
      blocks: expect.stringContaining(`"title":"Bill"`),
      trouble: null,
    });
    expect(hook()).toMatchObject({ value: "1", everyMinutes: 0, critterId: "bramble" });

    await pass(15);
    expect(service.answers).toHaveBeenCalledTimes(2);
  });

  it("reads nothing for a critter another computer runs, or a view somebody else built", async () => {
    const { service } = keep(cribWith("runner-2"));

    await pass(60);
    expect(service.answers).not.toHaveBeenCalled();

    await store.show("crib-1", "uid-2", view, "[]");

    const { service: ours } = keep();

    await pass(60);
    expect(ours.answers).not.toHaveBeenCalled();
  });

  it("keeps the last good reading while a service is down, and asks no agent to mend it", async () => {
    const { service, notes } = keep();

    await pass(16);
    service.answers.mockRejectedValue(new Error("Failed to fetch"));
    await pass(60);

    await expect(reading()).resolves.toMatchObject({
      blocks: expect.stringContaining("Bill"),
      trouble: "unreachable",
      problem: "Failed to fetch",
    });
    expect(queued()).toEqual([]);
    // Said once, however long it lasts.
    expect(notes).toEqual(["Couldn't read its view, The post: Failed to fetch"]);

    service.answers.mockResolvedValue({ post: [] });
    await pass(viewSettings.retryMinutes + 1);
    await expect(reading()).resolves.toMatchObject({ trouble: null, problem: null });
    expect(hook()).toMatchObject({ value: "0" });
  });

  it("asks its agent to mend a view whose service changed, once, and only if it stays changed", async () => {
    const { service } = keep();

    service.answers.mockResolvedValue({ post: [{ headline: "Bill" }] });
    await pass(16);
    await expect(reading()).resolves.toMatchObject({ trouble: "changed" });
    expect(queued()).toEqual([]);

    await pass(3 * 60);
    expect(queued()).toEqual([
      expect.objectContaining({
        critterId: "bramble",
        createdBy: "uid-1",
        title: expect.stringContaining("with show_view (piece letterbox-1)"),
      }),
    ]);

    // Three hours on already, so this is an hour short of when it may ask again.
    skip((viewSettings.mendAgainHours - 4) * 60);
    await pass(10);
    expect(queued()).toHaveLength(1);

    skip(60);
    await pass(10);
    expect(queued()).toHaveLength(2);
  });

  it("answers what people ask of its views: a fresh reading, or an older page of a chat", async () => {
    const chat = recipe({
      glance: undefined,
      blocks: [
        {
          kind: "chat",
          data: `{ "messages": post.{ "id": says, "from": who, "text": says, "at": at }, "older": next }`,
        },
      ],
    });

    await store.show("crib-1", "uid-1", { ...view, recipe: chat }, "[]");

    const { service } = keep();

    service.answers.mockImplementation(async (older) => ({
      post: [{ who: "Mum", says: older ?? "Newest", at: "2026-12-24T08:00:00Z" }],
      next: "page-2",
    }));

    const page = store.ask("crib-1", "uid-2", view, "page-2");

    await pass(0.1);
    expect(JSON.parse((await page) ?? "")).toMatchObject({ messages: [{ text: "page-2" }] });

    const fresh = store.ask("crib-1", "uid-2", view, null);

    await pass(0.1);
    await expect(fresh).resolves.toBeNull();
    await expect(reading()).resolves.toMatchObject({ blocks: expect.stringContaining("Newest") });

    service.answers.mockRejectedValue(new SourceTrouble("unreachable", "Post is down."));

    const refused = expect(store.ask("crib-1", "uid-2", view, null)).rejects.toThrow(
      "Post is down.",
    );

    await pass(0.1);
    await refused;

    const gone = expect(
      store.ask("crib-1", "uid-2", { ...view, furnitureId: "shed" }, null),
    ).rejects.toThrow("no such view");

    await pass(0.1);
    await gone;
  });

  it("clears away what somebody asked and never came back for", async () => {
    firestore.docs.set("cribs/crib-1/viewAsks/old", {
      furnitureId: "letterbox-1",
      critterId: "bramble",
      older: null,
      answer: null,
      problem: null,
      over: false,
      askedBy: "uid-2",
      askedAt: { toMillis: () => start - 60 * minute },
    });

    const { service } = keep();

    await pass(0.1);
    expect(firestore.docs.has("cribs/crib-1/viewAsks/old")).toBe(false);
    expect(service.answers).not.toHaveBeenCalled();
  });
});
