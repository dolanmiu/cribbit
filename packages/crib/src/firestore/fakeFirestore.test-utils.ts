import type { Firestore } from "firebase/firestore";

/**
 * Just enough of Firestore, in memory, to run the store against: documents by
 * path, listeners that hear every write, and server timestamps stamped at a
 * fixed moment.
 */
export const firestore = (() => {
  const serverTime = { kind: "serverTimestamp" };
  /** `increment(by)`, which a write resolves against what the field held. */
  type Increment = { readonly kind: "increment"; readonly by: number };
  const isIncrement = (value: unknown): value is Increment =>
    typeof value === "object" && value !== null && (value as Increment).kind === "increment";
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
    exists: () => docs.has(path),
    data: () => docs.get(path),
  });
  const childrenOf = (path: string) =>
    [...docs.keys()]
      .filter((key) => key.startsWith(`${path}/`) && !key.slice(path.length + 1).includes("/"))
      .map(snapshotOf);
  const write = (path: string, data: Record<string, unknown>) => {
    const held = docs.get(path) ?? {};
    const counted = Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        key,
        isIncrement(value) ? (Number(held[key]) || 0) + value.by : value,
      ]),
    );

    docs.set(path, stamp(counted) as Record<string, unknown>);
  };
  /** An update: each field given takes the place of the one held. */
  const update = (path: string, data: Record<string, unknown>) => {
    write(path, { ...docs.get(path), ...data });
  };
  const isMap = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    value !== serverTime &&
    !isIncrement(value);
  /** `data` laid over `held` as a merging set lays it: map into map, counting each increment. */
  const mergeMaps = (
    held: Record<string, unknown>,
    data: Record<string, unknown>,
  ): Record<string, unknown> => ({
    ...held,
    ...Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        key,
        isMap(value)
          ? mergeMaps(isMap(held[key]) ? held[key] : {}, value)
          : isIncrement(value)
            ? (Number(held[key]) || 0) + value.by
            : value,
      ]),
    ),
  });
  const merge = (path: string, data: Record<string, unknown>) => {
    write(path, mergeMaps(docs.get(path) ?? {}, data));
  };
  const remove = (path: string) => {
    docs.delete(path);
  };
  /**
   * Tells every listener of a write on a later turn, as Firestore raises its
   * snapshot events for a local write from its own queue, never inside the
   * write call: a listener that writes hears its own write after it returns.
   * It still comes before the write's promise settles, as the real one does
   * before the server has the write, so a test awaiting a write sees it heard.
   */
  const notifyAll = () => queueMicrotask(() => listeners.forEach((listener) => listener.notify()));
  /** A single write, refused as the rules would when `commits.before` throws. */
  const commit = async (apply: () => void) => {
    commits.before();
    apply();
    notifyAll();
  };

  return {
    docs,
    commits,
    serverTime,
    stampedAt,
    module: {
      serverTimestamp: () => serverTime,
      increment: (by: number): Increment => ({ kind: "increment", by }),
      Timestamp: { fromMillis: (ms: number) => ({ toMillis: () => ms }) },
      collection: (_db: unknown, path: string) => ({ path, collection: true }),
      collectionGroup: (_db: unknown, id: string) => ({ group: id }),
      doc: (_db: unknown, path: string) => ({ path }),
      getDoc: async (ref: { path: string }) => snapshotOf(ref.path),
      where: (field: string, _op: string, value: unknown) => ({ field, value }),
      limit: () => null,
      query: (
        ref: { group: string } | { path: string; collection: true },
        ...parts: readonly ({ field: string; value: unknown } | null)[]
      ) => ({ ...ref, conditions: parts.filter((part) => part !== null) }),
      getDocs: async (
        ref: ({ group: string } | { path: string; collection: true }) & {
          conditions?: readonly { field: string; value: unknown }[];
        },
      ) => {
        const found =
          "path" in ref
            ? childrenOf(ref.path)
            : [...docs.keys()]
                .filter((path) => path.split("/").at(-2) === ref.group)
                .map(snapshotOf);

        return {
          docs: found.filter((snapshot) =>
            (ref.conditions ?? []).every(({ field, value }) => snapshot.data()?.[field] === value),
          ),
        };
      },
      onSnapshot: (
        ref: {
          path: string;
          collection?: boolean;
          conditions?: readonly { field: string; value: unknown }[];
        },
        onNext: (snapshot: unknown) => void,
      ) => {
        const matching = () =>
          childrenOf(ref.path).filter((snapshot) =>
            (ref.conditions ?? []).every(({ field, value }) => snapshot.data()?.[field] === value),
          );
        const listener = {
          path: ref.path,
          collection: ref.collection === true,
          notify: () =>
            onNext(ref.collection === true ? { docs: matching() } : snapshotOf(ref.path)),
        };
        listeners.add(listener);
        listener.notify();

        return () => listeners.delete(listener);
      },
      setDoc: (
        ref: { path: string },
        data: Record<string, unknown>,
        options?: { readonly merge?: boolean },
      ) => commit(() => (options?.merge ? merge : write)(ref.path, data)),
      updateDoc: (ref: { path: string }, data: Record<string, unknown>) =>
        commit(() => update(ref.path, data)),
      deleteDoc: (ref: { path: string }) => commit(() => remove(ref.path)),
      writeBatch: () => {
        const writes: (() => void)[] = [];

        return {
          set: (
            ref: { path: string },
            data: Record<string, unknown>,
            options?: { readonly merge?: boolean },
          ) => writes.push(() => (options?.merge ? merge : write)(ref.path, data)),
          update: (ref: { path: string }, data: Record<string, unknown>) =>
            writes.push(() => update(ref.path, data)),
          delete: (ref: { path: string }) => writes.push(() => remove(ref.path)),
          commit: () => commit(() => writes.forEach((apply) => apply())),
        };
      },
      runTransaction: async <Result>(
        _db: unknown,
        run: (transaction: {
          get: (ref: { path: string }) => Promise<ReturnType<typeof snapshotOf>>;
          set: (
            ref: { path: string },
            data: Record<string, unknown>,
            options?: { readonly merge?: boolean },
          ) => void;
          update: (ref: { path: string }, data: Record<string, unknown>) => void;
          delete: (ref: { path: string }) => void;
        }) => Promise<Result>,
      ): Promise<Result> => {
        const writes: (() => void)[] = [];

        const result = await run({
          get: async (ref) => snapshotOf(ref.path),
          set: (ref, data, options) =>
            writes.push(() => (options?.merge ? merge : write)(ref.path, data)),
          update: (ref, data) => writes.push(() => update(ref.path, data)),
          delete: (ref) => writes.push(() => remove(ref.path)),
        });
        await commit(() => writes.forEach((apply) => apply()));

        return result;
      },
    },
  };
})();

/** Stands in for the Firestore instance, which the fake module never looks at. */
export const db = {} as Firestore;

/** Empties the database and lets every write through again, between tests. */
export const resetFirestore = (): void => {
  firestore.docs.clear();
  firestore.commits.before = () => {};
};
