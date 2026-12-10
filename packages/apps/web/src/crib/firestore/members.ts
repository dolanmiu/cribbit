import {
  collection,
  type Firestore,
  onSnapshot,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from "firebase/firestore";

import { estimate } from "@cribbit/crib/firestore";
import { cribChildPath, type MemberDocument } from "@cribbit/models";

import type { CribMember } from "../cribSnapshot";

/** The crib's members, the owner first and then in the order they joined, as every player lists them. */
export const membersOf = (docs: readonly QueryDocumentSnapshot[]): CribMember[] => {
  return docs
    .map((snapshot): CribMember => {
      const { uid, role, displayName, photoUrl, joinedAt } = snapshot.data(
        estimate,
      ) as MemberDocument;

      return { uid, role, displayName, photoUrl, joinedAtMs: joinedAt.toMillis() };
    })
    .sort(
      (a, b) =>
        Number(b.role === "owner") - Number(a.role === "owner") ||
        a.joinedAtMs - b.joinedAtMs ||
        (a.uid < b.uid ? -1 : 1),
    );
};

/** Follows who is in the crib, reporting them now and whenever someone joins or leaves. */
export const watchMembers = (
  db: Firestore,
  cribId: string,
  onChange: (members: readonly CribMember[]) => void,
  onError: (error: unknown) => void,
): (() => void) => {
  return onSnapshot(
    collection(db, cribChildPath(cribId, "members")),
    (snapshot: QuerySnapshot) => onChange(membersOf(snapshot.docs)),
    onError,
  );
};
