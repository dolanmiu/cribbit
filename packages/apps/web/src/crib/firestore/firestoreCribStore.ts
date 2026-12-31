import { doc, type Firestore, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";

import { furnitureSpecs } from "@punktown/crib";
import {
  answerQuestion,
  createBriefStore,
  createChatStore,
  createConsultStore,
  createFreeWillStore,
  createFurnishingsStore,
  createHireStore,
  createKeepsakeStore,
  createLarderStore,
  createMemoryStore,
  createPetStore,
  createPluginStore,
  createRunnerWrites,
  createScheduleStore,
  createTankStore,
  createTaskWrites,
  createViewStore,
  freshTank,
  homeCrib,
  listMemberships,
  moveIn,
  purseChange,
  purseRef,
  sendCritter,
  tankRef,
} from "@punktown/crib/firestore";
import {
  cribChildPath,
  cribPath,
  type FurnitureDocument,
  furniturePrices,
  isTreasure,
  mainPlanId,
} from "@punktown/models";

import type { Account } from "../../account/account";
import type { CribStore } from "../cribStore";
import { followCrib } from "./followCrib";
import { foundCrib } from "./founding";
import { createPlanWrites } from "./planWrites";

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
 * Cribs in Firestore. The documents' shapes come from `@punktown/models`, and
 * the rules refuse any write that strays from them, so what is read back is
 * trusted to have that shape.
 */
export const createFirestoreCribStore = (db: Firestore): CribStore => {
  const furnishings = createFurnishingsStore(db);
  const pluginStore = createPluginStore(db);
  const larderStore = createLarderStore(db);
  const tankStore = createTankStore(db);
  const petStore = createPetStore(db);
  const planWrites = createPlanWrites(db);

  return {
    chats: createChatStore(db),
    consults: createConsultStore(db),
    hires: createHireStore(db),
    keepsakes: createKeepsakeStore(db),
    briefs: createBriefStore(db),
    schedules: createScheduleStore(db),
    freeWills: createFreeWillStore(db),
    memories: createMemoryStore(db),
    views: createViewStore(db),
    setHook: furnishings.setHook,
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

    watch: followCrib(db),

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

    async setTaskLimit(cribId, taskLimitMinutes) {
      await updateDoc(doc(db, cribPath(cribId)), { taskLimitMinutes });
    },

    async setMergeOnAccept(cribId, mergeOnAccept) {
      await updateDoc(doc(db, cribPath(cribId)), { mergeOnAccept });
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

    restorePlan: (cribId, uid, change) => planWrites.restore(cribId, uid, change),

    // A batch, not a transaction, so the piece shows at once: the purse moves
    // by the price on the server, and the rules refuse the whole write if the
    // crib can't cover it by then. A treasure costs nothing, so leaves the
    // purse be. A tank is set up fresh in the same write, so it's never
    // without its upkeep.
    async placeFurniture(cribId, uid, { id, kind, at, rotation, storey = 0 }, purse, minute) {
      const piece: Record<keyof FurnitureDocument, unknown> = {
        kind,
        at,
        rotation,
        storey,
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

    async moveFurniture(cribId, id, { at, rotation, storey = 0 }) {
      await updateDoc(doc(db, cribChildPath(cribId, "furniture", id)), {
        at,
        rotation,
        storey,
      });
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

    buyPetSupplies: (cribId, uid, basket, purse) => petStore.buy(cribId, uid, basket, purse),

    plant: (cribId, uid, furnitureId, plant) => petStore.plant(cribId, uid, furnitureId, plant),

    takeOutPlant: (cribId, uid, furnitureId, plant) =>
      petStore.takeOut(cribId, uid, furnitureId, plant),
    adoptPet: (cribId, uid, pet, minute, purse) => petStore.adopt(cribId, uid, pet, minute, purse),
    renamePet: (cribId, uid, petId, name) => petStore.rename(cribId, uid, petId, name),

    ...createRunnerWrites(db),
    ...createTaskWrites(db),
  };
};
