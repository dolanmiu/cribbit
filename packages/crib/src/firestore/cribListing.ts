import {
  collectionGroup,
  doc,
  type Firestore,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import {
  collections,
  cribChildPath,
  type CribDocument,
  cribPath,
  type MemberDocument,
  type MemberRole,
} from "@punktown/models";

import { estimate } from "./readCrib";

/** One crib someone belongs to, as far as their membership says. */
export type Membership = {
  readonly cribId: string;
  readonly role: MemberRole;
  readonly joinedAtMs: number;
};

/** One crib someone belongs to, named as a list of their cribs shows it. */
export type CribListing = Membership & {
  readonly name: string;
  /** Who owns it, as its members see them. */
  readonly ownerName: string;
};

/**
 * Every crib `uid` belongs to, the one joined first first. People can be in
 * several cribs, their own and the ones they've been invited into, so every
 * surface that opens a crib starts here. It needs the collection-group index
 * on `members.uid` in production.
 */
export const listMemberships = async (db: Firestore, uid: string): Promise<Membership[]> => {
  const uidField: keyof MemberDocument = "uid";
  const found = await getDocs(
    query(collectionGroup(db, collections.members), where(uidField, "==", uid)),
  );

  return found.docs
    .map((snapshot) => {
      const { role, joinedAt } = snapshot.data(estimate) as MemberDocument;

      // A membership lives at cribs/{cribId}/members/{uid}.
      return { cribId: snapshot.ref.path.split("/")[1], role, joinedAtMs: joinedAt.toMillis() };
    })
    .sort((a, b) => a.joinedAtMs - b.joinedAtMs || (a.cribId < b.cribId ? -1 : 1));
};

/**
 * Every crib `uid` belongs to with its name and owner, read for a list to
 * choose from. A membership left behind by a crib that has since gone is
 * left out.
 */
export const listCribs = async (db: Firestore, uid: string): Promise<CribListing[]> => {
  const memberships = await listMemberships(db, uid);
  const listed = await Promise.all(
    memberships.map(async (membership): Promise<CribListing | null> => {
      const crib = await getDoc(doc(db, cribPath(membership.cribId)));

      if (!crib.exists()) {
        return null;
      }

      const { name, ownerUid } = crib.data() as CribDocument;
      const owner = await getDoc(doc(db, cribChildPath(membership.cribId, "members", ownerUid)));
      const ownerName = (owner.data() as MemberDocument | undefined)?.displayName ?? "Someone";

      return { ...membership, name, ownerName };
    }),
  );

  return listed.filter((crib) => crib !== null);
};

/**
 * The crib to open when nobody has said which: the one they own, or else the
 * one they joined first, so a new invite never moves anyone out of their own.
 */
export const homeCrib = (cribs: readonly Membership[]): string | null => {
  return (cribs.find(({ role }) => role === "owner") ?? cribs[0])?.cribId ?? null;
};
