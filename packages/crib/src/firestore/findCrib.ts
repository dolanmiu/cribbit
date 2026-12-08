import { collectionGroup, type Firestore, getDocs, limit, query, where } from "firebase/firestore";

import { collections, type MemberDocument } from "@cribbit/models";

/**
 * The crib `uid` is a member of, if any. Everyone has at most one crib for
 * now, so every surface that signs someone in opens it the same way. It needs
 * the collection-group index on `members.uid` in production.
 */
export const findCrib = async (db: Firestore, uid: string): Promise<string | null> => {
  const uidField: keyof MemberDocument = "uid";
  const memberships = await getDocs(
    query(collectionGroup(db, collections.members), where(uidField, "==", uid), limit(1)),
  );
  const [membership] = memberships.docs;

  // A membership lives at cribs/{cribId}/members/{uid}.
  return membership === undefined ? null : membership.ref.path.split("/")[1];
};
