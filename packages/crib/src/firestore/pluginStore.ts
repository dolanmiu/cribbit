import {
  collection,
  deleteDoc,
  doc,
  type Firestore,
  onSnapshot,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  serverTimestamp,
  setDoc,
  type WithFieldValue,
} from "firebase/firestore";

import { cribChildPath, type PluginDocument, type PluginPiece } from "@punktown/models";

import { likelyPieceFor } from "../furniture/pluginPieces";
import { estimate } from "./readCrib";

/** A remote MCP server in the crib, as every reader sees it. */
export type StoredPlugin = {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  /** Where its tools are used. */
  readonly piece: PluginPiece;
  /** When it was added, by the server's clock (estimated until the server has stamped it). */
  readonly addedAtMs: number;
};

/** A plugin as a player adds it. */
export type NewPlugin = Pick<StoredPlugin, "id" | "name" | "url" | "piece">;

/** A plugin as it may be stored: those added before plugins belonged anywhere lack a piece. */
type OlderPlugin = Omit<PluginDocument, "piece"> & Partial<Pick<PluginDocument, "piece">>;

/**
 * The crib's plugins in the order they were added, so every reader lists them
 * alike. One added before plugins belonged anywhere goes where its name says.
 */
export const pluginsOf = (docs: readonly QueryDocumentSnapshot[]): StoredPlugin[] => {
  return docs
    .map((snapshot) => {
      const { name, url, piece, addedAt } = snapshot.data(estimate) as OlderPlugin;

      return {
        id: snapshot.id,
        name,
        url,
        piece: piece ?? likelyPieceFor({ name, url }),
        addedAtMs: addedAt.toMillis(),
      };
    })
    .sort((a, b) => a.addedAtMs - b.addedAtMs || (a.id < b.id ? -1 : 1));
};

/** Reading and changing the remote MCP servers every critter's agent is given. */
export type PluginStore = {
  /** Follows the crib's plugins, reporting them now and whenever they change. Returns a stop. */
  watch(
    cribId: string,
    onChange: (plugins: readonly StoredPlugin[]) => void,
    onError: (error: Error) => void,
  ): () => void;
  /** Adds a plugin as `uid`. */
  add(cribId: string, uid: string, plugin: NewPlugin): Promise<void>;
  remove(cribId: string, pluginId: string): Promise<void>;
};

/**
 * Plugins over Firestore, for the web app, where players add them, and the
 * terminal, which hands them to its critter's agent with each task.
 */
export const createPluginStore = (db: Firestore): PluginStore => {
  const plugins = (cribId: string) => collection(db, cribChildPath(cribId, "plugins"));

  return {
    watch(cribId, onChange, onError) {
      return onSnapshot(
        plugins(cribId),
        (snapshot: QuerySnapshot) => onChange(pluginsOf(snapshot.docs)),
        onError,
      );
    },
    async add(cribId, uid, { id, name, url, piece }) {
      const added: WithFieldValue<PluginDocument> = {
        name,
        url,
        piece,
        addedBy: uid,
        addedAt: serverTimestamp(),
      };

      await setDoc(doc(db, cribChildPath(cribId, "plugins", id)), added);
    },
    async remove(cribId, pluginId) {
      await deleteDoc(doc(db, cribChildPath(cribId, "plugins", pluginId)));
    },
  };
};
