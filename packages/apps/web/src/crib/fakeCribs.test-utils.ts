import { vi } from "vitest";

import { basketCost, countOf, type StoredCritter } from "@punktown/crib";
import {
  acornSettings,
  costOf,
  type CribHosting,
  groceryKinds,
  olderTaskDefaults,
  type TallyKind,
} from "@punktown/models";

import { actOnHome } from "../building/homeAction";
import { applied, changeBetween } from "../building/homeChange";
import type { CribSnapshot } from "./cribSnapshot";
import type { CribStore } from "./cribStore";
import { applyClock, sampleCrib } from "./sampleCrib.test-utils";

/**
 * A crib store held in memory, standing in for Firestore. Clock and task
 * writes come straight back to the watcher, as Firestore's listener would
 * bring them; runner duties are only recorded, since what they write is
 * Firestore's business and `firestoreCribStore`'s tests.
 */
export const createFakeCribs = (crib: CribSnapshot = sampleCrib()) => {
  let current = crib;
  let watcher: ((crib: CribSnapshot) => void) | null = null;
  let failWatch: ((error: unknown) => void) | null = null;
  const changeFurniture = (
    change: (furniture: CribSnapshot["furniture"]) => CribSnapshot["furniture"],
    acorns = 0,
  ) => {
    current = {
      ...current,
      furniture: change(current.furniture),
      purse: { acorns: current.purse.acorns + acorns, stored: true },
    };
    watcher?.(current);
  };
  const priceOf = (id: string): number => {
    const piece = current.furniture.find((each) => each.id === id);

    return piece === undefined ? 0 : costOf(piece.kind);
  };
  const count = (kind: TallyKind, taskId: string) => {
    const { tallies } = current;

    current = {
      ...current,
      tallies: { ...tallies, [kind]: tallies[kind] + 1, last: { kind, taskId }, stored: true },
    };
  };
  const changeTasks = (change: (tasks: CribSnapshot["tasks"]) => CribSnapshot["tasks"]) => {
    current = { ...current, tasks: change(current.tasks) };
    watcher?.(current);
  };

  const cribs = {
    openCrib: vi.fn<CribStore["openCrib"]>(async () => current.cribId),
    foundCrib: vi.fn<CribStore["foundCrib"]>(async (account) => account.uid),
    renameCrib: vi.fn<CribStore["renameCrib"]>(async (_cribId, name) => {
      current = { ...current, name };
      watcher?.(current);
    }),
    watch: vi.fn((_cribId: string, onChange: (crib: CribSnapshot) => void, onError) => {
      watcher = onChange;
      failWatch = onError;
      onChange(current);

      return () => {
        watcher = null;
      };
    }),
    setClock: vi.fn(async (_cribId: string, clock) => {
      current = applyClock(current, clock);
      watcher?.(current);
    }),
    setHosting: vi.fn(async (_cribId: string, hosting: CribHosting) => {
      current = { ...current, hosting };
      watcher?.(current);
    }),
    setTaskLimit: vi.fn(async (_cribId: string, taskLimitMinutes: number | null) => {
      current = { ...current, taskLimitMinutes };
      watcher?.(current);
    }),
    setMergeOnAccept: vi.fn(async (_cribId: string, mergeOnAccept: boolean) => {
      current = { ...current, mergeOnAccept };
      watcher?.(current);
    }),
    setTimeZone: vi.fn(async (_cribId: string, timeZone: string) => {
      current = { ...current, timeZone };
      watcher?.(current);
    }),
    editPlan: vi.fn<CribStore["editPlan"]>(async (_cribId, _uid, action) => {
      const before = current.home;

      current = { ...current, home: actOnHome(before, action) };
      watcher?.(current);

      return changeBetween(before, current.home);
    }),
    restorePlan: vi.fn<CribStore["restorePlan"]>(async (_cribId, _uid, change) => {
      const before = current.home;

      current = { ...current, home: applied(before, change) };
      watcher?.(current);

      return current.home !== before;
    }),
    placeFurniture: vi.fn<CribStore["placeFurniture"]>(async (_cribId, _uid, piece) =>
      changeFurniture((furniture) => [...furniture, piece], -costOf(piece.kind)),
    ),
    moveFurniture: vi.fn<CribStore["moveFurniture"]>(async (_cribId, id, setting) =>
      changeFurniture((furniture) =>
        furniture.map((piece) => (piece.id === id ? { ...piece, ...setting } : piece)),
      ),
    ),
    removeFurniture: vi.fn<CribStore["removeFurniture"]>(async (_cribId, id) =>
      changeFurniture((furniture) => furniture.filter((piece) => piece.id !== id), priceOf(id)),
    ),
    sendCritter: vi.fn<CribStore["sendCritter"]>(async () => {}),
    keepTank: vi.fn<CribStore["keepTank"]>(async () => {}),
    buyPetSupplies: vi.fn<CribStore["buyPetSupplies"]>(async () => {}),
    plant: vi.fn<CribStore["plant"]>(async () => {}),
    takeOutPlant: vi.fn<CribStore["takeOutPlant"]>(async () => {}),
    adoptPet: vi.fn<CribStore["adoptPet"]>(async () => {}),
    renamePet: vi.fn<CribStore["renamePet"]>(async () => {}),
    // Delivered whole, as the rules would let it through with the acorns to pay.
    orderGroceries: vi.fn<CribStore["orderGroceries"]>(async (_cribId, _uid, basket) => {
      const { larder, purse } = current;

      current = {
        ...current,
        larder: Object.fromEntries(
          groceryKinds.flatMap((kind) =>
            larder[kind] === undefined && basket[kind] === undefined
              ? []
              : [[kind, countOf(larder, kind) + (basket[kind] ?? 0)]],
          ),
        ),
        purse: { acorns: purse.acorns - basketCost(basket), stored: true },
      };
      watcher?.(current);

      return { delivered: basket, refused: null };
    }),
    moveIn: vi.fn<CribStore["moveIn"]>(async (_cribId, { id: given, home, name, species }) => {
      const id = given ?? home;

      if (current.critters.some((critter) => critter.id === id)) {
        return;
      }

      const [first] = current.critters;
      const critter: StoredCritter = {
        ...first,
        ...{
          id,
          name,
          species,
          home,
          activity: null,
          question: null,
          workingAt: null,
          errand: null,
          quietSinceMs: null,
          runner: null,
        },
        status: "complete",
      };

      current = { ...current, critters: [...current.critters, critter] };
      watcher?.(current);
    }),
    perform: vi.fn<CribStore["perform"]>(async () => {}),
    stopRunner: vi.fn<CribStore["stopRunner"]>(async () => {}),
    setStatus: vi.fn<CribStore["setStatus"]>(async () => {}),
    setActivity: vi.fn<CribStore["setActivity"]>(async () => {}),
    setErrand: vi.fn<CribStore["setErrand"]>(async () => {}),
    setQuestion: vi.fn<CribStore["setQuestion"]>(async () => {}),
    setQuiet: vi.fn<CribStore["setQuiet"]>(async () => {}),
    addPlugin: vi.fn<CribStore["addPlugin"]>(async (_cribId, _uid, plugin) => {
      current = {
        ...current,
        plugins: [...current.plugins, { ...plugin, addedAtMs: Date.now() }],
      };
      watcher?.(current);
    }),
    removePlugin: vi.fn<CribStore["removePlugin"]>(async (_cribId, pluginId) => {
      current = { ...current, plugins: current.plugins.filter(({ id }) => id !== pluginId) };
      watcher?.(current);
    }),
    answerQuestion: vi.fn<CribStore["answerQuestion"]>(
      async (_cribId, critterId, questionId, answer) => {
        current = {
          ...current,
          critters: current.critters.map((critter) =>
            critter.id === critterId && critter.question?.id === questionId
              ? { ...critter, question: { ...critter.question, answer } }
              : critter,
          ),
        };
        watcher?.(current);
      },
    ),
    queue: vi.fn<CribStore["queue"]>(async (_cribId, { id, critterId, title, order }) =>
      changeTasks((tasks) => [
        ...tasks,
        {
          id,
          critterId,
          title,
          order,
          state: "queued",
          updatedAtMs: Date.now(),
          ...olderTaskDefaults,
        },
      ]),
    ),
    setState: vi.fn<CribStore["setState"]>(async (_cribId, taskId, state) =>
      changeTasks((tasks) => tasks.map((task) => (task.id === taskId ? { ...task, state } : task))),
    ),
    end: vi.fn<CribStore["end"]>(async (_cribId, taskId, { state, report }) => {
      const earned = state === "done" ? acornSettings.perTask : 0;

      if (state === "done") {
        count("done", taskId);
      }

      current = {
        ...current,
        purse: { acorns: current.purse.acorns + earned, stored: true },
      };
      changeTasks((tasks) =>
        tasks.map((task) => (task.id === taskId ? { ...task, state, report } : task)),
      );
    }),
    review: vi.fn<CribStore["review"]>(async (_cribId, taskId, { verdict, uid, followUp }) => {
      const reviewed = current.tasks.find((task) => task.id === taskId);

      if (reviewed === undefined || reviewed.review !== null) {
        return false;
      }

      count("lookedOver", taskId);
      changeTasks((tasks) => [
        ...tasks.map((task) =>
          task.id === taskId ? { ...task, review: { verdict, by: uid, atMs: Date.now() } } : task,
        ),
        ...(followUp === null
          ? []
          : [
              {
                ...followUp,
                critterId: reviewed.critterId,
                state: "queued" as const,
                updatedAtMs: Date.now(),
                ...olderTaskDefaults,
                followUpOf: taskId,
              },
            ]),
      ]);

      return true;
    }),
    withdraw: vi.fn<CribStore["withdraw"]>(async (_cribId, taskId) =>
      changeTasks((tasks) => tasks.filter((task) => task.id !== taskId || task.state !== "queued")),
    ),
    tell: vi.fn<CribStore["tell"]>(async () => true),
    heard: vi.fn<CribStore["heard"]>(async () => {}),
    keepSession: vi.fn<CribStore["keepSession"]>(async () => {}),
    askToStop: vi.fn<CribStore["askToStop"]>(async (_cribId, taskId, uid) =>
      changeTasks((tasks) =>
        tasks.map((task) => (task.id === taskId ? { ...task, stop: { by: uid, atMs: 0 } } : task)),
      ),
    ),
    askToUndo: vi.fn<CribStore["askToUndo"]>(async (_cribId, taskId, uid) =>
      changeTasks((tasks) =>
        tasks.map((task) =>
          task.id === taskId ? { ...task, undo: { by: uid, atMs: 0, said: null } } : task,
        ),
      ),
    ),
    answerUndo: vi.fn<CribStore["answerUndo"]>(async () => {}),
    answerMerge: vi.fn<CribStore["answerMerge"]>(async () => {}),
    keepsakes: { leave: vi.fn<CribStore["keepsakes"]["leave"]>(async () => {}) },
    briefs: {
      read: vi.fn<CribStore["briefs"]["read"]>(
        async (_cribId, critterId) =>
          current.briefs.find((brief) => brief.critterId === critterId) ?? null,
      ),
      write: vi.fn<CribStore["briefs"]["write"]>(async () => {}),
    },
    // Nobody has a schedule unless a test gives them one.
    schedules: {
      watch: vi.fn<CribStore["schedules"]["watch"]>(() => () => {}),
      change: vi.fn<CribStore["schedules"]["change"]>(async () => true),
      start: vi.fn<CribStore["schedules"]["start"]>(async () => true),
    },
    // Nor has anyone said what a critter does with its own time, so it has the usual calls.
    freeWills: {
      watch: vi.fn<CribStore["freeWills"]["watch"]>((_cribId, onChange) => {
        onChange([]);
        return () => {};
      }),
      change: vi.fn<CribStore["freeWills"]["change"]>(async () => true),
    },
    // Nor does anyone ask anyone anything.
    consults: {
      watch: vi.fn<CribStore["consults"]["watch"]>(() => () => {}),
      answer: vi.fn<CribStore["consults"]["answer"]>(async () => {}),
    },
    // Nor does anyone offer anyone a job.
    hires: {
      offer: vi.fn<CribStore["hires"]["offer"]>(async () => {}),
      answer: vi.fn<CribStore["hires"]["answer"]>(async () => true),
      end: vi.fn<CribStore["hires"]["end"]>(async () => {}),
    },
    // Nor does anyone remember anything but what a test has them.
    memories: {
      read: vi.fn<CribStore["memories"]["read"]>(
        async (_cribId, id) => current.memories.find(({ critterId }) => critterId === id) ?? null,
      ),
      write: vi.fn<CribStore["memories"]["write"]>(async () => {}),
      unfile: vi.fn<CribStore["memories"]["unfile"]>(async () => {}),
    },
    // Nor does any piece show a view.
    views: {
      watch: vi.fn<CribStore["views"]["watch"]>((_cribId, onChange) => {
        onChange(current.views);
        return () => {};
      }),
      watchReading: vi.fn<CribStore["views"]["watchReading"]>(() => () => {}),
      readReading: vi.fn<CribStore["views"]["readReading"]>(async () => null),
      show: vi.fn<CribStore["views"]["show"]>(async () => {}),
      keep: vi.fn<CribStore["views"]["keep"]>(async () => {}),
      fail: vi.fn<CribStore["views"]["fail"]>(async () => {}),
      remove: vi.fn<CribStore["views"]["remove"]>(async () => {}),
      ask: vi.fn<CribStore["views"]["ask"]>(async () => null),
      watchAsks: vi.fn<CribStore["views"]["watchAsks"]>(() => () => {}),
      answer: vi.fn<CribStore["views"]["answer"]>(async () => {}),
      forget: vi.fn<CribStore["views"]["forget"]>(async () => {}),
    },
    setHook: vi.fn<CribStore["setHook"]>(async () => {}),
    // Nobody chats in a fake crib unless a test starts one.
    chats: {
      watch: vi.fn<CribStore["chats"]["watch"]>(() => () => {}),
      start: vi.fn<CribStore["chats"]["start"]>(async () => true),
      say: vi.fn<CribStore["chats"]["say"]>(async () => {}),
      end: vi.fn<CribStore["chats"]["end"]>(async () => {}),
    },
  } satisfies CribStore;

  return {
    cribs,
    /** Changes the stored crib, as another player's write would. */
    change(next: CribSnapshot) {
      current = next;
      watcher?.(current);
    },
    /** Breaks the crib's listener, as losing access to it would. */
    breakWatch() {
      failWatch?.(new Error("permission-denied"));
    },
  };
};
