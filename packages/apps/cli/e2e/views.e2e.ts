import { doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { rm } from "node:fs/promises";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { mendViewTitle, showViewTitle, type StoredView } from "@punktown/crib";
import {
  createPluginStore,
  createTaskWrites,
  createViewStore,
  purseChange,
  startingPurse,
} from "@punktown/crib/firestore";
import { cribChildPath, furniturePrices, mainPurseId } from "@punktown/models";

import { makeRunFolder, type RunFolder, until } from "./checkout";
import { crittersOf, foundCrib, type Person, signUp, taskOf, taskTitled } from "./emulators";
import { type PostService, startPostService } from "./postService";
import { marked, type RunningTerminal, startTerminal } from "./terminal";

const letterbox = { id: "letterbox-1", kind: "letterbox" } as const;

let run: RunFolder;
let person: Person;
let cribId = "";
let service: PostService;
let terminal: RunningTerminal | null = null;
let critterId = "";

/** Buys the crib a letterbox, as a player does in Buy mode. */
const buyLetterbox = async (): Promise<void> => {
  const { db, uid } = person;
  const batch = writeBatch(db);

  batch.set(doc(db, cribChildPath(cribId, "furniture", letterbox.id)), {
    kind: letterbox.kind,
    at: { x: 2, z: 2 },
    rotation: 0,
    placedBy: uid,
    placedAt: serverTimestamp(),
  });
  batch.set(
    doc(db, cribChildPath(cribId, "purses", mainPurseId)),
    purseChange(startingPurse, -furniturePrices.letterbox, "bought", letterbox.id, uid),
    { merge: true },
  );
  await batch.commit();
};

const readingNow = () => createViewStore(person.db).readReading(cribId, letterbox.id);

/** The letterbox's view as it's stored now. */
const viewNow = (): Promise<StoredView> =>
  new Promise((resolve, reject) => {
    const stop = createViewStore(person.db).watch(
      cribId,
      ([view]) => {
        if (view !== undefined) {
          resolve(view);
          queueMicrotask(() => stop());
        }
      },
      reject,
    );
  });

const done = (title: string) =>
  until(async () => {
    const id = await taskTitled(person, cribId, title);
    const task = id === null ? null : await taskOf(person, cribId, id);

    expect(task).toMatchObject({ state: "done" });
    return task;
  });

beforeAll(async () => {
  run = await makeRunFolder();
  service = await startPostService();
  service.holds([{ subject: "Gas bill" }]);
  person = await signUp(run.configDir, "views@example.com");
  cribId = await foundCrib(person);
  await buyLetterbox();
  await createPluginStore(person.db).add(cribId, person.uid, {
    id: "post",
    name: "Post",
    url: service.url,
    piece: "letterbox",
  });
  terminal = startTerminal(["--no-refresh", "--no-chats"], run);
  critterId = await until(async () => {
    const [id] = (await crittersOf(person, cribId)).keys();

    expect(id).toBeDefined();
    return id;
  });
});

afterEach((context) => {
  if (context.task.result?.state === "fail") {
    console.error(`What the terminal printed:\n${terminal?.printed().slice(-4000)}`);
  }
});

afterAll(async () => {
  await terminal?.stop();
  service.stop();
  await rm(run.folder, { recursive: true, force: true });
});

describe("a view of a real service", () => {
  it("is built once by an agent, from what the service really answers", async () => {
    const title = showViewTitle("Post", letterbox, "What's in the post");

    await createTaskWrites(person.db).queue(cribId, {
      id: "show-the-post",
      critterId,
      title,
      order: 1,
      createdBy: person.uid,
    });
    await done(title);

    expect(await viewNow()).toMatchObject({ asked: "What's in the post", critterId });
    expect(await readingNow()).toMatchObject({
      blocks: expect.stringContaining("Gas bill"),
      trouble: null,
    });
  });

  it("is read again for whoever asks, without an agent", async () => {
    const agents = await marked(run.trail, "agent");

    service.holds([{ subject: "Gas bill" }, { subject: "A postcard" }]);
    await createViewStore(person.db).ask(cribId, person.uid, await viewNow(), null);

    expect((await readingNow())?.blocks).toContain("A postcard");
    expect(await marked(run.trail, "agent")).toEqual(agents);
  });

  it("keeps its last good reading when the service changes, and has it mended", async () => {
    const views = createViewStore(person.db);
    const view = await viewNow();

    service.holds([{ heading: "A parcel card" }]);
    await expect(views.ask(cribId, person.uid, view, null)).rejects.toThrow(/title is missing/);
    expect(await readingNow()).toMatchObject({
      blocks: expect.stringContaining("A postcard"),
      trouble: "changed",
    });

    // Twice running, so it's no hiccup, and worth an agent's turn.
    await expect(views.ask(cribId, person.uid, view, null)).rejects.toThrow(/title is missing/);
    await done(mendViewTitle(letterbox));
    expect(await readingNow()).toMatchObject({
      blocks: expect.stringContaining("A parcel card"),
      trouble: null,
    });
  });
});
