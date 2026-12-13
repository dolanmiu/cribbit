import {
  doc,
  type DocumentSnapshot,
  type Firestore,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";

import {
  type Boards,
  furnitureSpecs,
  type RunningCrib,
  type Sheet,
  type StoredChat,
  type StoredTank,
  type Tallies,
} from "@cribbit/crib";
import {
  answerQuestion,
  createBoardStore,
  createChatStore,
  createFurnishingsStore,
  createKeepsakeStore,
  createLarderStore,
  createPluginStore,
  createRunnerWrites,
  createSheetStore,
  createTankStore,
  createTaskWrites,
  freshTank,
  homeCrib,
  listMemberships,
  moveIn,
  type Purse,
  purseChange,
  purseOf,
  purseRef,
  sendCritter,
  type StoredHook,
  type StoredKeepsake,
  type StoredPlugin,
  talliesOf,
  talliesRef,
  tankRef,
  watchRunningCrib,
} from "@cribbit/crib/firestore";
import {
  cribChildPath,
  cribPath,
  type FurnitureDocument,
  furniturePrices,
  isTreasure,
  mainPlanId,
  type PlanDocument,
} from "@cribbit/models";

import type { Account } from "../../account/account";
import type { BuildPlan } from "../../building/plan/buildPlan";
import type { PlacedFurniture } from "../../furniture/footprint";
import type { CribMember, CribStore } from "../cribSnapshot";
import { foundCrib } from "./founding";
import { watchMembers } from "./members";
import { createPlanWrites } from "./planWrites";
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
  const larderStore = createLarderStore(db);
  const tankStore = createTankStore(db);
  const planWrites = createPlanWrites(db);

  return {
    async openCrib(account, preferred) {
      const memberships = await listMemberships(db, account.uid);
      const chosen =
        memberships.find(({ cribId }) => cribId === preferred)?.cribId ?? homeCrib(memberships);

      if (chosen !== null) {
        return chosen;
      }

      // Everyone's first crib is founded at their own uid, so two tabs (or a
      // remounted effect) racing to found it make the same documents. The rules
      // refuse the second founding outright, and its tab opens the first's crib.
      try {
        await foundCribAt(db, account.uid, account);
      } catch (error) {
        const founded = homeCrib(await listMemberships(db, account.uid));

        if (founded === null) {
          throw error;
        }

        return founded;
      }

      return account.uid;
    },

    // Their own crib always lives at their uid, so founding it twice is refused.
    async foundCrib(account) {
      await foundCribAt(db, account.uid, account);

      return account.uid;
    },

    async renameCrib(cribId, name) {
      await updateDoc(doc(db, cribPath(cribId)), { name });
    },

    // The crib as runners see it (its larder too), its plan, its furniture,
    // its purse and its tallies are held back until all have reported once,
    // so the meadow never opens half-loaded, buys from a purse it hasn't
    // heard, takes the tallies it first hears for treasures just found, or
    // orders into a larder it thinks is empty; hooks, boards, sheets,
    // keepsakes, chats, plugins, members and tanks only add to it, so they
    // follow when heard: a tank not heard yet shows freshly kept.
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
      let members: readonly CribMember[] = [];
      let tanks: readonly StoredTank[] = [];
      let purse: Purse | undefined;
      let tallies: Tallies | undefined;
      const report = () => {
        if (
          running !== undefined &&
          plan !== undefined &&
          furniture !== undefined &&
          purse !== undefined &&
          tallies !== undefined
        ) {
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
            members,
            purse,
            tallies,
            tanks,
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
        tankStore.watch(
          cribId,
          (kept) => {
            tanks = kept;
            report();
          },
          onError,
        ),
        watchMembers(
          db,
          cribId,
          (people) => {
            members = people;
            report();
          },
          onError,
        ),
        onSnapshot(
          purseRef(db, cribId),
          (snapshot: DocumentSnapshot) => {
            purse = purseOf(snapshot);
            report();
          },
          onError,
        ),
        onSnapshot(
          talliesRef(db, cribId),
          (snapshot: DocumentSnapshot) => {
            tallies = talliesOf(snapshot);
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

    async setTimeZone(cribId, timeZone) {
      await updateDoc(doc(db, cribPath(cribId)), { timeZone });
    },

    addPlugin: (cribId, uid, plugin) => pluginStore.add(cribId, uid, plugin),

    removePlugin: (cribId, pluginId) => pluginStore.remove(cribId, pluginId),

    answerQuestion: (cribId, critterId, questionId, answer, uid) =>
      answerQuestion(db, cribId, critterId, questionId, answer, uid),

    moveIn: (cribId, critter, clock) => moveIn(db, cribId, critter, clock),

    editPlan: (cribId, uid, action) => planWrites.edit(cribId, uid, action),

    restorePlan: (cribId, uid, from, to) => planWrites.restore(cribId, uid, from, to),

    // A batch, not a transaction, so the piece shows at once: the purse moves
    // by the price on the server, and the rules refuse the whole write if the
    // crib can't cover it by then. A treasure costs nothing, so leaves the
    // purse be. A tank is set up fresh in the same write, so it's never
    // without its upkeep.
    async placeFurniture(cribId, uid, { id, kind, at, rotation }, purse, minute) {
      const piece: Record<keyof FurnitureDocument, unknown> = {
        kind,
        at,
        rotation,
        placedBy: uid,
        placedAt: serverTimestamp(),
      };
      const batch = writeBatch(db);

      batch.set(doc(db, cribChildPath(cribId, "furniture", id)), piece);

      if (!isTreasure(kind)) {
        batch.set(
          purseRef(db, cribId),
          purseChange(purse, -furniturePrices[kind], "bought", id, uid),
          { merge: true },
        );
      }

      if (furnitureSpecs[kind].habitat !== undefined) {
        batch.set(tankRef(db, cribId, id), freshTank(uid, minute));
      }

      await batch.commit();
    },

    async moveFurniture(cribId, id, { at, rotation }) {
      await updateDoc(doc(db, cribChildPath(cribId, "furniture", id)), { at, rotation });
    },

    async removeFurniture(cribId, id, uid) {
      await furnishings.removePiece(cribId, id, uid);
    },

    orderGroceries: (cribId, uid, basket, purse, larder) =>
      larderStore.order(cribId, uid, basket, purse, larder),

    sendCritter: (cribId, uid, critterId, furnitureId, errand) =>
      sendCritter(db, cribId, critterId, furnitureId, errand, uid),

    keepTank: (cribId, uid, furnitureId, care, minute, known) =>
      tankStore.keep(cribId, uid, furnitureId, care, minute, known),

    ...createRunnerWrites(db),
    ...createTaskWrites(db),
  };
};
