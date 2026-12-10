import {
  doc,
  type DocumentSnapshot,
  type Firestore,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";

import type { Boards, RunningCrib, Sheet, StoredChat } from "@cribbit/crib";
import {
  createBoardStore,
  createChatStore,
  createFurnishingsStore,
  createKeepsakeStore,
  createPluginStore,
  createRunnerWrites,
  createSheetStore,
  createTaskWrites,
  findCrib,
  type StoredHook,
  type StoredKeepsake,
  type StoredPlugin,
  watchRunningCrib,
} from "@cribbit/crib/firestore";
import {
  cribChildPath,
  cribPath,
  type CritterDocument,
  type FurnitureDocument,
  mainPlanId,
  type PlanDocument,
} from "@cribbit/models";

import type { Account } from "../../account/account";
import type { BuildPlan } from "../../building/plan/buildPlan";
import type { PlacedFurniture } from "../../furniture/footprint";
import type { CribStore } from "../cribSnapshot";
import { rebaseEdit } from "../planEdits";
import { foundCrib } from "./founding";
import { planOf } from "./readPlan";

/** Writes a new crib and everything in it as one batch, so it is never half-founded. */
const foundCribAt = async (db: Firestore, cribId: string, account: Account): Promise<void> => {
  const founding = foundCrib(account);
  const batch = writeBatch(db);

  batch.set(doc(db, cribPath(cribId)), founding.crib);
  batch.set(doc(db, cribChildPath(cribId, "members", account.uid)), founding.membership);
  batch.set(doc(db, cribChildPath(cribId, "plans", mainPlanId)), founding.plan);
  for (const [id, critter] of Object.entries(founding.critters)) {
    batch.set(doc(db, cribChildPath(cribId, "critters", id)), critter);
  }
  for (const [id, task] of Object.entries(founding.tasks)) {
    batch.set(doc(db, cribChildPath(cribId, "tasks", id)), task);
  }
  await batch.commit();
};

/**
 * Cribs in Firestore. The documents' shapes come from `@cribbit/models`, and
 * the rules refuse any write that strays from them, so what is read back is
 * trusted to have that shape.
 */
export const createFirestoreCribStore = (db: Firestore): CribStore => {
  const furnishings = createFurnishingsStore(db);
  const keepsakeStore = createKeepsakeStore(db);
  const chatStore = createChatStore(db);
  const pluginStore = createPluginStore(db);
  const boardStore = createBoardStore(db);
  const sheetStore = createSheetStore(db);

  return {
    async openCrib(account) {
      const cribId = await findCrib(db, account.uid);

      if (cribId !== null) {
        return cribId;
      }

      // Everyone's first crib is founded at their own uid, so two tabs (or a
      // remounted effect) racing to found it make the same documents. The rules
      // refuse the second founding outright, and its tab opens the first's crib.
      try {
        await foundCribAt(db, account.uid, account);
      } catch (error) {
        const founded = await findCrib(db, account.uid);

        if (founded === null) {
          throw error;
        }

        return founded;
      }

      return account.uid;
    },

    // The crib as runners see it, its plan and its furniture are held back
    // until all have reported once, so the meadow never opens half-loaded;
    // hooks, boards, sheets, keepsakes, chats and plugins only add to it, so they follow when heard.
    watch(cribId, onChange, onError) {
      let running: RunningCrib | undefined;
      let plan: BuildPlan | undefined;
      let furniture: readonly PlacedFurniture[] | undefined;
      let hooks: readonly StoredHook[] = [];
      let keepsakes: readonly StoredKeepsake[] = [];
      let chats: readonly StoredChat[] = [];
      let plugins: readonly StoredPlugin[] = [];
      let boards: Boards = { layouts: [], cards: [] };
      let sheets: readonly Sheet[] = [];
      const report = () => {
        if (running !== undefined && plan !== undefined && furniture !== undefined) {
          onChange({
            ...running,
            plan,
            furniture,
            hooks,
            boards,
            sheets,
            keepsakes,
            chats,
            plugins,
          });
        }
      };
      const listeners = [
        watchRunningCrib(
          db,
          cribId,
          (crib) => {
            running = crib;
            report();
          },
          onError,
        ),
        onSnapshot(
          doc(db, cribChildPath(cribId, "plans", mainPlanId)),
          (snapshot: DocumentSnapshot) => {
            plan = planOf(snapshot.data() as PlanDocument | undefined);
            report();
          },
          onError,
        ),
        furnishings.watch(
          cribId,
          (furnished) => {
            furniture = furnished.furniture;
            hooks = furnished.hooks;
            report();
          },
          onError,
        ),
        keepsakeStore.watch(
          cribId,
          (left) => {
            keepsakes = left;
            report();
          },
          onError,
        ),
        chatStore.watch(
          cribId,
          (said) => {
            chats = said;
            report();
          },
          onError,
        ),
        pluginStore.watch(
          cribId,
          (added) => {
            plugins = added;
            report();
          },
          onError,
        ),
        boardStore.watch(
          cribId,
          (kept) => {
            boards = kept;
            report();
          },
          onError,
        ),
        sheetStore.watch(
          cribId,
          (filed) => {
            sheets = filed;
            report();
          },
          onError,
        ),
      ];

      return () => listeners.forEach((stop) => stop());
    },

    // Setting the clock starts it counting from now, so it is kept as of now too.
    async setClock(cribId, { minute, speed }) {
      const now = serverTimestamp();

      await updateDoc(doc(db, cribPath(cribId)), {
        clock: { minute, speed, setAt: now, keptAt: now },
      });
    },

    async setHosting(cribId, hosting) {
      await updateDoc(doc(db, cribPath(cribId)), { hosting });
    },

    addPlugin: (cribId, uid, plugin) => pluginStore.add(cribId, uid, plugin),

    removePlugin: (cribId, pluginId) => pluginStore.remove(cribId, pluginId),

    async answerQuestion(cribId, critterId, questionId, answer) {
      const ref = doc(db, cribChildPath(cribId, "critters", critterId));

      await runTransaction(db, async (transaction) => {
        const { question } = ((await transaction.get(ref)).data() ??
          {}) as Partial<CritterDocument>;

        if (question?.id === questionId && question.answer === null) {
          transaction.update(ref, { question: { ...question, answer } });
        }
      });
    },

    async editPlan(cribId, uid, action) {
      const ref = doc(db, cribChildPath(cribId, "plans", mainPlanId));

      await runTransaction(db, async (transaction) => {
        const stored = planOf((await transaction.get(ref)).data() as PlanDocument | undefined);
        // Written even when the change no longer fits, so the plan comes back
        // to the player who tried it and their screen drops what was refused.
        const { nodes, walls, openings, nextId } = rebaseEdit(stored, action);

        transaction.set(ref, {
          nodes,
          walls,
          openings,
          nextId,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      });
    },

    async placeFurniture(cribId, uid, { id, kind, at, rotation }) {
      const piece: Record<keyof FurnitureDocument, unknown> = {
        kind,
        at,
        rotation,
        placedBy: uid,
        placedAt: serverTimestamp(),
      };

      await setDoc(doc(db, cribChildPath(cribId, "furniture", id)), piece);
    },

    async moveFurniture(cribId, id, { at, rotation }) {
      await updateDoc(doc(db, cribChildPath(cribId, "furniture", id)), { at, rotation });
    },

    async removeFurniture(cribId, id) {
      await furnishings.removePiece(cribId, id);
    },

    ...createRunnerWrites(db),
    ...createTaskWrites(db),
  };
};
