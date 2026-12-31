import {
  collection,
  deleteDoc,
  doc,
  type Firestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Timestamp,
  updateDoc,
} from "firebase/firestore";

import { collections, runnerSettings, type ServerDocument, serverPath } from "@punktown/models";

/** This server's place on the roster of PunkTown's servers, until it leaves. */
export type Roster = {
  /** Takes this server off the roster, so the others take its cribs on at once. */
  readonly leave: () => Promise<void>;
};

export type RosterOptions = {
  /** Hears the servers running now, this one among them, whenever that may have changed. */
  readonly onChange: (serverIds: readonly string[]) => void;
  /** Hears that the roster can't be followed, which leaves this server unable to share. */
  readonly onError: (error: unknown) => void;
  /** Hears a heartbeat that didn't land, which the next may. */
  readonly log: (line: string) => void;
};

const beatOf = (data: Partial<ServerDocument> | undefined): number | null =>
  (data?.heartbeatAt as Timestamp | null | undefined)?.toMillis() ?? null;

/**
 * Puts this server on the roster the servers share the hosted cribs out by,
 * beating as a runner does in a crib, and follows who else is on it. A server
 * counts while it beat within `staleAfterSeconds` of this one's own last
 * beat: both are stamped by the database's clock, so no server's own clock
 * decides another is gone. Each beat, this one's or another's, looks again,
 * which is how a server that died drops off. One gone past
 * `forgetAfterSeconds` is cleared away, since it can't clear itself.
 */
export const joinRoster = (
  db: Firestore,
  serverId: string,
  { onChange, onError, log }: RosterOptions,
): Roster => {
  const own = doc(db, serverPath(serverId));
  const ago = (seconds: number, from: number): number => from - seconds * 1000;
  const reasonOf = (error: unknown): string =>
    error instanceof Error ? error.message : String(error);

  setDoc(own, { startedAt: serverTimestamp(), heartbeatAt: serverTimestamp() }).catch(onError);

  const beating = setInterval(() => {
    updateDoc(own, { heartbeatAt: serverTimestamp() }).catch((error: unknown) =>
      log(`Couldn't beat on the roster: ${reasonOf(error)}`),
    );
  }, runnerSettings.heartbeatSeconds * 1000);

  const unwatch = onSnapshot(
    collection(db, collections.servers),
    ({ docs }) => {
      const beats = docs.map((server) => ({
        id: server.id,
        beat: beatOf(server.data() as Partial<ServerDocument>),
      }));
      const ownBeat = beats.find(({ id }) => id === serverId)?.beat ?? null;

      // Until its own entry has landed, it can't tell who else is still here.
      if (ownBeat === null) {
        return;
      }

      onChange(
        beats
          .filter(
            ({ beat }) => beat !== null && beat >= ago(runnerSettings.staleAfterSeconds, ownBeat),
          )
          .map(({ id }) => id),
      );
      beats
        .filter(
          ({ beat }) => beat !== null && beat < ago(runnerSettings.forgetAfterSeconds, ownBeat),
        )
        .forEach(({ id }) => {
          deleteDoc(doc(db, serverPath(id))).catch(() => undefined);
        });
    },
    onError,
  );

  return {
    leave: async () => {
      clearInterval(beating);
      unwatch();
      await deleteDoc(own);
    },
  };
};
