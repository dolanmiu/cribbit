import {
  collection,
  doc,
  type Firestore,
  onSnapshot,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";

import { type ChatDocument, chatDocumentId, chatSettings, cribChildPath } from "@punktown/models";

import { chatIsLive, type StoredChat } from "../chats/chats";
import { estimate } from "./readCrib";

const chatOf = (id: string, data: ChatDocument): StoredChat => ({
  id,
  critters: data.critters,
  lines: data.lines,
  over: data.over,
  updatedAtMs: data.updatedAt.toMillis(),
});

/** Every chat the crib's pairs of critters have had, each as it last stood. */
export const chatsOf = (docs: readonly QueryDocumentSnapshot[]): StoredChat[] =>
  docs.map((snapshot) => chatOf(snapshot.id, snapshot.data(estimate) as ChatDocument));

/** Following and adding to the chats critters' agents have on the bench. */
export type ChatStore = {
  /** Follows the crib's chats, reporting them now and whenever they change. Returns a stop. */
  watch(
    cribId: string,
    onChange: (chats: readonly StoredChat[]) => void,
    onError: (error: Error) => void,
  ): () => void;
  /**
   * Starts `critterId` chatting with `otherId`, as `uid`, in place of the
   * last chat the two had, with `opening` said already if it has its line.
   * Says whether it did: the two may each go to start one at once, and only
   * the first does, so nothing it said is written over.
   */
  start(
    cribId: string,
    uid: string,
    critterId: string,
    otherId: string,
    opening?: string,
  ): Promise<boolean>;
  /** Adds the next line to `chat`, which ends it once it's said out. */
  say(cribId: string, chat: StoredChat, line: string): Promise<void>;
  /** Ends a chat before it's said out, as when an agent had nothing to say. */
  end(cribId: string, chatId: string): Promise<void>;
};

/**
 * Chats over Firestore, for the terminals whose agents take turns in them and
 * the web app, which shows what's said over the critters' heads.
 */
export const createChatStore = (db: Firestore): ChatStore => {
  const chat = (cribId: string, chatId: string) => doc(db, cribChildPath(cribId, "chats", chatId));

  return {
    watch(cribId, onChange, onError) {
      return onSnapshot(
        collection(db, cribChildPath(cribId, "chats")),
        (snapshot: QuerySnapshot) => onChange(chatsOf(snapshot.docs)),
        onError,
      );
    },
    async start(cribId, uid, critterId, otherId, opening) {
      const ref = chat(cribId, chatDocumentId(critterId, otherId));

      return runTransaction(db, async (transaction) => {
        const last = (await transaction.get(ref)).data() as ChatDocument | undefined;

        if (last !== undefined && chatIsLive(chatOf(ref.id, last), Date.now())) {
          return false;
        }

        transaction.set(ref, {
          critters: [critterId, otherId],
          lines: opening === undefined ? [] : [opening],
          over: false,
          startedBy: uid,
          startedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return true;
      });
    },
    async say(cribId, { id, lines }, line) {
      const said = [...lines, line];

      await updateDoc(chat(cribId, id), {
        lines: said,
        over: said.length >= chatSettings.mostLines,
        updatedAt: serverTimestamp(),
      });
    },
    async end(cribId, chatId) {
      await updateDoc(chat(cribId, chatId), { over: true, updatedAt: serverTimestamp() });
    },
  };
};
