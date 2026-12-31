import {
  collection,
  deleteDoc,
  doc,
  type Firestore,
  getDoc,
  onSnapshot,
  query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  type WithFieldValue,
} from "firebase/firestore";

import { estimate, listCribs } from "@punktown/crib/firestore";
import {
  collections,
  cribChildPath,
  type InviteDocument,
  invitePath,
  type MemberDocument,
} from "@punktown/models";

import { inviteLastsMs, isInviteCode, newInviteCode } from "./inviteLinks";
import type { Invite, People } from "./people";

const inviteOf = (code: string, stored: InviteDocument): Invite => {
  return {
    code,
    cribId: stored.cribId,
    cribName: stored.cribName,
    createdByName: stored.createdByName,
    expiresAtMs: stored.expiresAt.toMillis(),
  };
};

/** The crib's invites, the one that runs longest first, which is the newest. */
const invitesOf = (docs: readonly QueryDocumentSnapshot[]): Invite[] => {
  return docs
    .map((snapshot) => inviteOf(snapshot.id, snapshot.data(estimate) as InviteDocument))
    .sort((a, b) => b.expiresAtMs - a.expiresAtMs);
};

/**
 * People and invites in Firestore. Nobody adds anyone else: each person
 * writes their own membership with an open invite, which the rules check
 * belongs to that crib and hasn't run out.
 */
export const createFirestorePeople = (db: Firestore): People => {
  const inviteField: keyof InviteDocument = "cribId";

  return {
    listCribs: (uid) => listCribs(db, uid),

    async readInvite(code) {
      if (!isInviteCode(code)) {
        return null;
      }

      const snapshot = await getDoc(doc(db, invitePath(code)));

      return snapshot.exists() ? inviteOf(code, snapshot.data() as InviteDocument) : null;
    },

    async join({ code, cribId }, { uid, displayName, photoUrl }) {
      const membership: WithFieldValue<MemberDocument> = {
        uid,
        role: "player",
        displayName,
        photoUrl,
        joinedAt: serverTimestamp(),
        invite: code,
      };

      await setDoc(doc(db, cribChildPath(cribId, "members", uid)), membership);
    },

    async removeMember(cribId, uid) {
      await deleteDoc(doc(db, cribChildPath(cribId, "members", uid)));
    },

    async openInvite({ cribId, name }, owner) {
      const code = newInviteCode();
      const expiresAtMs = Date.now() + inviteLastsMs;
      const invite: WithFieldValue<InviteDocument> = {
        cribId,
        cribName: name,
        createdBy: owner.uid,
        createdByName: owner.displayName,
        createdAt: serverTimestamp(),
        expiresAt: Timestamp.fromMillis(expiresAtMs),
      };

      await setDoc(doc(db, invitePath(code)), invite);

      return { code, cribId, cribName: name, createdByName: owner.displayName, expiresAtMs };
    },

    async withdrawInvite(code) {
      await deleteDoc(doc(db, invitePath(code)));
    },

    watchInvites(cribId, onChange, onError) {
      return onSnapshot(
        query(collection(db, collections.invites), where(inviteField, "==", cribId)),
        (snapshot: QuerySnapshot) => onChange(invitesOf(snapshot.docs)),
        onError,
      );
    },
  };
};
