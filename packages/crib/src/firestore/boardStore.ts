import {
  collection,
  deleteDoc,
  doc,
  type Firestore,
  getDocs,
  onSnapshot,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";

import { type BoardDocument, type CardDocument, cribChildPath } from "@cribbit/models";

import type { BoardCard, BoardLayout, Boards } from "../furniture/board";

/** Every board's layout, as stored. */
export const layoutsOf = (docs: readonly QueryDocumentSnapshot[]): BoardLayout[] => {
  return docs.map((snapshot) => {
    const data = snapshot.data() as BoardDocument;

    return { furnitureId: snapshot.id, columns: data.columns, lanes: data.lanes };
  });
};

/** Every card on every board, as stored. */
export const cardsOf = (docs: readonly QueryDocumentSnapshot[]): BoardCard[] => {
  return docs.map((snapshot) => {
    const data = snapshot.data() as CardDocument;

    return {
      id: snapshot.id,
      furnitureId: data.furnitureId,
      title: data.title,
      note: data.note,
      column: data.column,
      lane: data.lane,
      critterId: data.critterId,
      order: data.order,
    };
  });
};

/**
 * Reading and writing the crib's kanban boards. Agents write them through
 * the crib's tools, as the person running them; the meadow only reads them.
 */
export type BoardStore = {
  /** Every board's layout and card, read once. */
  read(cribId: string): Promise<Boards>;
  /** Follows every board, reporting once both layouts and cards are heard from, and on each change. */
  watch(
    cribId: string,
    onChange: (boards: Boards) => void,
    onError: (error: Error) => void,
  ): () => void;
  /** Sets a board's columns and lanes, as the person `uid`. */
  lay(cribId: string, uid: string, layout: BoardLayout): Promise<void>;
  /** Writes a card whole, new or changed, as the person `uid`. */
  write(cribId: string, uid: string, card: BoardCard): Promise<void>;
  /** Takes a card off its board. */
  remove(cribId: string, cardId: string): Promise<void>;
};

export const createBoardStore = (db: Firestore): BoardStore => {
  const boards = (cribId: string) => collection(db, cribChildPath(cribId, "boards"));
  const cards = (cribId: string) => collection(db, cribChildPath(cribId, "cards"));

  return {
    async read(cribId) {
      const [layouts, written] = await Promise.all([
        getDocs(boards(cribId)),
        getDocs(cards(cribId)),
      ]);

      return { layouts: layoutsOf(layouts.docs), cards: cardsOf(written.docs) };
    },
    watch(cribId, onChange, onError) {
      let layouts: readonly BoardLayout[] | undefined;
      let written: readonly BoardCard[] | undefined;
      const report = () => {
        if (layouts !== undefined && written !== undefined) {
          onChange({ layouts, cards: written });
        }
      };
      const listeners = [
        onSnapshot(
          boards(cribId),
          (snapshot: QuerySnapshot) => {
            layouts = layoutsOf(snapshot.docs);
            report();
          },
          onError,
        ),
        onSnapshot(
          cards(cribId),
          (snapshot: QuerySnapshot) => {
            written = cardsOf(snapshot.docs);
            report();
          },
          onError,
        ),
      ];

      return () => listeners.forEach((stop) => stop());
    },
    async lay(cribId, uid, { furnitureId, columns, lanes }) {
      await setDoc(doc(db, cribChildPath(cribId, "boards", furnitureId)), {
        columns,
        lanes,
        setBy: uid,
        setAt: serverTimestamp(),
      });
    },
    async write(cribId, uid, { id, ...card }) {
      await setDoc(doc(db, cribChildPath(cribId, "cards", id)), {
        ...card,
        writtenBy: uid,
        writtenAt: serverTimestamp(),
      });
    },
    async remove(cribId, cardId) {
      await deleteDoc(doc(db, cribChildPath(cribId, "cards", cardId)));
    },
  };
};
