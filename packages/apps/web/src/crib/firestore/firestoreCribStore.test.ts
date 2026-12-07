import type { Firestore } from "firebase/firestore";
import { afterEach, describe, expect, it, vi } from "vitest";

import { pip } from "../../account/fakeAccounts.test-utils";
import { emptyPlan } from "../../building/plan/buildPlan";
import { built, p, wallBetween } from "../../building/planFixtures.test-utils";
import type { CribSnapshot } from "../cribSnapshot";
import { createFirestoreCribStore } from "./firestoreCribStore";

/**
 * Just enough of Firestore, in memory, to run the store against: documents by
 * path, listeners that hear every write, and server timestamps stamped at a
 * fixed moment.
 */
const firestore = vi.hoisted(() => {
  const serverTime = { kind: "serverTimestamp" };
  const stampedAt = 5_000;
  const docs = new Map<string, Record<string, unknown>>();
  const commits: { before: () => void } = { before: () => {} };
  const listeners = new Set<{ path: string; collection: boolean; notify: () => void }>();

  const stamp = (value: unknown): unknown => {
    if (value === serverTime) {
      return { seconds: 5, nanoseconds: 0, toMillis: () => stampedAt };
    }
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, stamp(inner)]));
    }
    return value;
  };
  const snapshotOf = (path: string) => ({
    id: path.split("/").at(-1),
    ref: { path },
    data: () => docs.get(path),
  });
  const childrenOf = (path: string) =>
    [...docs.keys()]
      .filter((key) => key.startsWith(`${path}/`) && !key.slice(path.length + 1).includes("/"))
      .map(snapshotOf);
  const write = (path: string, data: Record<string, unknown>) => {
    docs.set(path, stamp(data) as Record<string, unknown>);
  };
  const notifyAll = () => listeners.forEach((listener) => listener.notify());

  return {
    docs,
    commits,
    serverTime,
    stampedAt,
    module: {
      serverTimestamp: () => serverTime,
      collection: (_db: unknown, path: string) => ({ path, collection: true }),
      collectionGroup: (_db: unknown, id: string) => ({ group: id }),
      doc: (_db: unknown, path: string) => ({ path }),
      where: (field: string, _op: string, value: unknown) => ({ field, value }),
      limit: () => null,
      query: (
        { group }: { group: string },
        { field, value }: { field: string; value: unknown },
      ) => ({ group, field, value }),
      getDocs: async ({
        group,
        field,
        value,
      }: {
        group: string;
        field: string;
        value: unknown;
      }) => ({
        docs: [...docs.entries()]
          .filter(([path, data]) => path.split("/").at(-2) === group && data[field] === value)
          .map(([path]) => snapshotOf(path)),
      }),
      onSnapshot: (
        ref: { path: string; collection?: boolean },
        onNext: (snapshot: unknown) => void,
        onError: (error: unknown) => void,
      ) => {
        const listener = {
          path: ref.path,
          collection: ref.collection === true,
          notify: () => {
            try {
              onNext(
                ref.collection === true ? { docs: childrenOf(ref.path) } : snapshotOf(ref.path),
              );
            } catch (error) {
              onError(error);
            }
          },
        };
        listeners.add(listener);
        listener.notify();

        return () => listeners.delete(listener);
      },
      writeBatch: () => {
        const writes: (() => void)[] = [];

        return {
          set: (ref: { path: string }, data: Record<string, unknown>) =>
            writes.push(() => write(ref.path, data)),
          update: (ref: { path: string }, data: Record<string, unknown>) =>
            writes.push(() => write(ref.path, { ...docs.get(ref.path), ...data })),
          commit: async () => {
            commits.before();
            writes.forEach((apply) => apply());
            notifyAll();
          },
        };
      },
      runTransaction: async (
        _db: unknown,
        run: (transaction: {
          get: (ref: { path: string }) => Promise<ReturnType<typeof snapshotOf>>;
          set: (ref: { path: string }, data: Record<string, unknown>) => void;
        }) => Promise<void>,
      ) => {
        await run({
          get: async (ref) => snapshotOf(ref.path),
          set: (ref, data) => write(ref.path, data),
        });
        notifyAll();
      },
    },
  };
});

vi.mock("firebase/firestore", () => firestore.module);

const db = {} as Firestore;

afterEach(() => {
  firestore.docs.clear();
  firestore.commits.before = () => {};
});

function watchCrib(cribId: string) {
  const store = createFirestoreCribStore(db);
  const seen: CribSnapshot[] = [];
  const errors: unknown[] = [];
  const stop = store.watch(
    cribId,
    (crib) => seen.push(crib),
    (error) => errors.push(error),
  );

  return { store, seen, errors, stop, latest: () => seen.at(-1) };
}

describe("createFirestoreCribStore", () => {
  it("founds a crib on someone's first visit, and opens the same one after", async () => {
    const store = createFirestoreCribStore(db);
    const cribId = await store.openCrib(pip);

    expect(cribId).toBe(pip.uid);
    expect(firestore.docs.get(`cribs/${pip.uid}`)).toMatchObject({
      ownerUid: pip.uid,
      clock: { speed: "play" },
    });
    expect(firestore.docs.get(`cribs/${pip.uid}/members/${pip.uid}`)).toMatchObject({
      role: "owner",
      invite: null,
    });
    expect(await store.openCrib(pip)).toBe(pip.uid);
  });

  it("opens the crib another tab founded first, when its own founding is refused", async () => {
    firestore.commits.before = () => {
      firestore.docs.set(`cribs/elsewhere/members/${pip.uid}`, { uid: pip.uid });
      throw new Error("permission-denied");
    };

    expect(await createFirestoreCribStore(db).openCrib(pip)).toBe("elsewhere");
  });

  it("gives up when the crib can neither be founded nor found", async () => {
    firestore.commits.before = () => {
      throw new Error("unavailable");
    };

    await expect(createFirestoreCribStore(db).openCrib(pip)).rejects.toThrow("unavailable");
  });

  it("reports the whole crib once every part has arrived, then on every change", async () => {
    const { store, latest, stop } = watchCrib(await createFirestoreCribStore(db).openCrib(pip));

    expect(latest()).toMatchObject({
      cribId: pip.uid,
      clock: { speed: "play", setAtMs: firestore.stampedAt },
      plan: emptyPlan,
    });
    expect(latest()?.critters.map((critter) => critter.name)).toEqual(["Bramble", "Clover", "Pip"]);
    expect(latest()?.tasks).toHaveLength(3);

    await store.setClock(
      pip.uid,
      { minute: 700, speed: "pause" },
      {
        pip: { levels: latest()!.critters[2].needs.levels, tending: "fun", minute: 700 },
      },
    );

    expect(latest()?.clock).toEqual({ minute: 700, speed: "pause", setAtMs: firestore.stampedAt });
    expect(latest()?.critters.find((critter) => critter.id === "pip")?.needs).toMatchObject({
      tending: "fun",
      minute: 700,
    });
    stop();
  });

  it("says when the crib it is watching is gone", () => {
    const { errors } = watchCrib("missing");

    expect(errors).toEqual([new Error("This crib no longer exists.")]);
  });

  it("replays each building gesture on the plan as it is stored", async () => {
    const { store, latest } = watchCrib(await createFirestoreCribStore(db).openCrib(pip));
    const walls = built([p(0, 0), p(4, 0)]);
    const wall = wallBetween(walls, p(0, 0), p(4, 0));

    await store.editPlan(pip.uid, pip.uid, { type: "buildWalls", paths: [[p(0, 0), p(4, 0)]] });
    const nextId = latest()?.plan.nextId;
    await store.editPlan(pip.uid, pip.uid, {
      type: "fitOpening",
      id: "o99",
      wall,
      kind: "door",
      offset: 2,
    });

    expect(Object.keys(latest()?.plan.openings ?? {})).toEqual([`o${nextId}`]);
    expect(firestore.docs.get(`cribs/${pip.uid}/plans/main`)).toMatchObject({ updatedBy: pip.uid });
  });

  it("starts from an empty plan if the stored one is missing", async () => {
    const store = createFirestoreCribStore(db);

    await store.editPlan("bare", pip.uid, { type: "buildWalls", paths: [[p(0, 0), p(4, 0)]] });

    expect(Object.keys(firestore.docs.get("cribs/bare/plans/main")?.walls ?? {})).toHaveLength(1);
  });
});
