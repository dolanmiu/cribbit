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

import { cribChildPath, type SheetDocument } from "@punktown/models";

import type { NewSheet, Sheet } from "../furniture/sheets";

/** Every sheet, as stored. */
export const sheetsOf = (docs: readonly QueryDocumentSnapshot[]): Sheet[] => {
  return docs.map((snapshot) => {
    const data = snapshot.data() as SheetDocument;

    return {
      id: snapshot.id,
      furnitureId: data.furnitureId,
      title: data.title,
      text: data.text,
      keptIn: data.keptIn,
      critterId: data.critterId,
      writtenAtMs: data.writtenAt?.toMillis() ?? null,
    };
  });
};

/**
 * Reading and writing the sheets the crib's furniture keeps, such as a
 * filing cabinet's notes. Agents write them through the crib's tools, as the
 * person running them; the meadow only reads them.
 */
export type SheetStore = {
  /** Every sheet, read once. */
  read(cribId: string): Promise<Sheet[]>;
  /** Follows every sheet, reporting them all at first and on each change. */
  watch(
    cribId: string,
    onChange: (sheets: Sheet[]) => void,
    onError: (error: Error) => void,
  ): () => void;
  /** Writes a sheet whole, new or changed, as the person `uid`. */
  write(cribId: string, uid: string, sheet: NewSheet): Promise<void>;
  /** Takes a sheet away. */
  remove(cribId: string, sheetId: string): Promise<void>;
};

export const createSheetStore = (db: Firestore): SheetStore => {
  const sheets = (cribId: string) => collection(db, cribChildPath(cribId, "sheets"));

  return {
    async read(cribId) {
      return sheetsOf((await getDocs(sheets(cribId))).docs);
    },
    watch(cribId, onChange, onError) {
      return onSnapshot(
        sheets(cribId),
        (snapshot: QuerySnapshot) => onChange(sheetsOf(snapshot.docs)),
        onError,
      );
    },
    async write(cribId, uid, { id, ...sheet }) {
      await setDoc(doc(db, cribChildPath(cribId, "sheets", id)), {
        ...sheet,
        writtenBy: uid,
        writtenAt: serverTimestamp(),
      });
    },
    async remove(cribId, sheetId) {
      await deleteDoc(doc(db, cribChildPath(cribId, "sheets", sheetId)));
    },
  };
};
