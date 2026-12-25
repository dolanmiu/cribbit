import {
  collection,
  doc,
  type Firestore,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import {
  cribChildPath,
  type FurnitureDocument,
  furnitureKinds,
  furniturePrices,
  type HookDocument,
  hookDocumentId,
  isTreasure,
  type PlantingDocument,
} from "@cribbit/models";

import { furnitureSpecs } from "../furniture/catalogue";
import type { StandingPiece } from "../runningCrib";
import { plantingRef, suppliesChange, suppliesRef } from "./petStore";
import { purseChange, purseOf, purseRef } from "./purse";

/** What one of a piece's hooks shows, and how it was wired up. */
export type StoredHook = Omit<HookDocument, "setBy" | "setAt"> & {
  /** When it was last written, or `null` while the server has yet to stamp it. */
  readonly setAtMs: number | null;
};

/** A hook as an agent writes it, with what it shows and how it was wired up. */
export type NewHook = Omit<StoredHook, "setAtMs">;

const byId = <Item extends { readonly id: string }>(a: Item, b: Item): number => {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
};

/**
 * The pieces standing in the crib, in id order so every reader lists them
 * alike. A piece of a kind this build doesn't sell yet, placed from a newer
 * one, is left out rather than drawn or described as something it isn't.
 */
export const furnitureOf = (docs: readonly QueryDocumentSnapshot[]): StandingPiece[] => {
  return docs
    .map((snapshot) => ({ id: snapshot.id, ...(snapshot.data() as FurnitureDocument) }))
    .filter(({ kind }) => (furnitureKinds as readonly string[]).includes(kind))
    .map(({ id, kind, at, rotation, storey = 0 }) => ({
      id,
      kind,
      at: { x: at.x, z: at.z },
      rotation,
      ...(storey > 0 ? { storey } : {}),
    }))
    .sort(byId);
};

/** Every hook wired up in the crib, in id order. */
export const hooksOf = (docs: readonly QueryDocumentSnapshot[]): StoredHook[] => {
  return docs
    .map((snapshot) => ({ id: snapshot.id, data: snapshot.data() as HookDocument }))
    .sort(byId)
    .map(({ data }) => ({
      furnitureId: data.furnitureId,
      hook: data.hook,
      value: data.value,
      wiring: data.wiring,
      everyMinutes: data.everyMinutes,
      critterId: data.critterId,
      setAtMs: data.setAt?.toMillis() ?? null,
    }));
};

/** Every hook key in the catalogue, so taking a piece away can clear whichever it had. */
const everyHookKey = [
  ...new Set(Object.values(furnitureSpecs).flatMap(({ hooks }) => hooks.map(({ key }) => key))),
];

/** The pieces standing in a crib, and every hook wired up on them. */
export type Furnishings = {
  readonly furniture: readonly StandingPiece[];
  readonly hooks: readonly StoredHook[];
};

/** Reading and writing what the crib's furniture shows. */
export type FurnishingsStore = {
  /** The pieces standing in the crib and every hook wired up on them, read once. */
  read(cribId: string): Promise<Furnishings>;
  /**
   * Follows the crib's furniture and hooks, reporting both once each has
   * been heard from, and again whenever either changes. Returns a stop.
   */
  watch(
    cribId: string,
    onChange: (furnishings: Furnishings) => void,
    onError: (error: Error) => void,
  ): () => void;
  /** Shows `hook` on its piece, as the person `uid` runs the agent that wired it up. */
  setHook(cribId: string, uid: string, hook: NewHook): Promise<void>;
  /**
   * Takes a piece away, and with it whatever its hooks showed and whatever it
   * kept, giving its price back to the crib's acorns as the person `uid`, and
   * an aquarium's plants back to the crib's supplies.
   */
  removePiece(cribId: string, furnitureId: string, uid: string): Promise<void>;
};

export const createFurnishingsStore = (db: Firestore): FurnishingsStore => {
  return {
    async read(cribId) {
      const [furniture, hooks] = await Promise.all([
        getDocs(collection(db, cribChildPath(cribId, "furniture"))),
        getDocs(collection(db, cribChildPath(cribId, "hooks"))),
      ]);

      return { furniture: furnitureOf(furniture.docs), hooks: hooksOf(hooks.docs) };
    },
    watch(cribId, onChange, onError) {
      let furniture: readonly StandingPiece[] | undefined;
      let hooks: readonly StoredHook[] | undefined;
      const report = () => {
        if (furniture !== undefined && hooks !== undefined) {
          onChange({ furniture, hooks });
        }
      };
      const listeners = [
        onSnapshot(
          collection(db, cribChildPath(cribId, "furniture")),
          (snapshot: QuerySnapshot) => {
            furniture = furnitureOf(snapshot.docs);
            report();
          },
          onError,
        ),
        onSnapshot(
          collection(db, cribChildPath(cribId, "hooks")),
          (snapshot: QuerySnapshot) => {
            hooks = hooksOf(snapshot.docs);
            report();
          },
          onError,
        ),
      ];

      return () => listeners.forEach((stop) => stop());
    },
    async setHook(cribId, uid, hook) {
      const id = hookDocumentId(hook.furnitureId, hook.hook);

      await setDoc(doc(db, cribChildPath(cribId, "hooks", id)), {
        ...hook,
        setBy: uid,
        setAt: serverTimestamp(),
      });
    },
    async removePiece(cribId, furnitureId, uid) {
      // Clearing a hook that was never wired up, or a tank's upkeep or planting
      // that was never kept, is harmless, and saves reading which were.
      const batch = writeBatch(db);
      const pieceRef = doc(db, cribChildPath(cribId, "furniture", furnitureId));
      const inside = (kept: "cards" | "sheets") =>
        getDocs(
          query(
            collection(db, cribChildPath(cribId, kept)),
            where("furnitureId", "==", furnitureId),
          ),
        );
      const [piece, purse, cards, sheets, planting] = await Promise.all([
        getDoc(pieceRef),
        getDoc(purseRef(db, cribId)),
        inside("cards"),
        inside("sheets"),
        getDoc(plantingRef(db, cribId, furnitureId)),
      ]);
      const planted: Partial<PlantingDocument["plants"]> =
        (planting.data() as PlantingDocument | undefined)?.plants ?? {};
      const kind = (piece.data() as FurnitureDocument | undefined)?.kind;

      // A treasure gives nothing back, and a kind this build doesn't sell yet is left for a newer one.
      if (kind !== undefined && !isTreasure(kind) && kind in furniturePrices) {
        const price = furniturePrices[kind];

        batch.set(
          purseRef(db, cribId),
          purseChange(purseOf(purse), price, "sold", furnitureId, uid),
          { merge: true },
        );
      }

      batch.delete(pieceRef);
      batch.delete(doc(db, cribChildPath(cribId, "boards", furnitureId)));
      batch.delete(doc(db, cribChildPath(cribId, "tanks", furnitureId)));
      batch.delete(plantingRef(db, cribId, furnitureId));
      batch.delete(doc(db, cribChildPath(cribId, "views", furnitureId)));
      batch.delete(doc(db, cribChildPath(cribId, "viewReadings", furnitureId)));

      // What grew in an aquarium goes back to the crib's supplies, to plant again.
      if (Object.values(planted).some((count) => (count ?? 0) > 0)) {
        batch.set(suppliesRef(db, cribId), suppliesChange(planted, "unplanted", furnitureId, uid), {
          merge: true,
        });
      }
      [...cards.docs, ...sheets.docs].forEach((kept) => batch.delete(kept.ref));

      for (const key of everyHookKey) {
        batch.delete(doc(db, cribChildPath(cribId, "hooks", hookDocumentId(furnitureId, key))));
      }

      await batch.commit();
    },
  };
};
