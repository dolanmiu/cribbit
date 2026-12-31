import { doc, type Firestore, getDoc } from "firebase/firestore";

import { type CribListing, listCribs } from "@punktown/crib/firestore";
import { cribChildPath } from "@punktown/models";

/** Which crib the terminal runs, or why it can't tell. */
export type CribChoice =
  | { readonly kind: "chosen"; readonly crib: CribListing }
  | { readonly kind: "none" }
  /**
   * More than one crib would do, and nothing says which: they're in several
   * and none was named, or the name fits more than one of them. `named` is
   * what `--crib` said, if anything.
   */
  | {
      readonly kind: "unsure";
      readonly named: string | null;
      readonly cribs: readonly CribListing[];
    }
  /** `--crib` names none of their cribs. */
  | { readonly kind: "unknown"; readonly named: string; readonly cribs: readonly CribListing[] };

/** The cribs `--crib` could mean: the one with that id, or else those with that name. */
const cribsNamed = (cribs: readonly CribListing[], named: string): CribListing[] => {
  const byId = cribs.filter(({ cribId }) => cribId === named);
  const wanted = named.trim().toLowerCase();

  return byId.length > 0 ? byId : cribs.filter(({ name }) => name.toLowerCase() === wanted);
};

/**
 * The crib this terminal runs. Someone can be in several cribs, their own and
 * those they've been invited into, and the checkout's critter belongs to one
 * of them. `--crib` says which; otherwise their only crib, or the one the
 * checkout's critter already lives in. Anything else is asked rather than
 * guessed, since moving a critter into the wrong crib puts its work in front
 * of the wrong people.
 */
export const chooseCrib = async (
  db: Firestore,
  uid: string,
  { named, home }: { readonly named: string | undefined; readonly home: string },
): Promise<CribChoice> => {
  const cribs = await listCribs(db, uid);

  if (cribs.length === 0) {
    return { kind: "none" };
  }

  if (named !== undefined) {
    const matching = cribsNamed(cribs, named);

    if (matching.length === 0) {
      return { kind: "unknown", named, cribs };
    }

    return matching.length === 1
      ? { kind: "chosen", crib: matching[0] }
      : { kind: "unsure", named, cribs: matching };
  }

  if (cribs.length === 1) {
    return { kind: "chosen", crib: cribs[0] };
  }

  for (const crib of cribs) {
    if ((await getDoc(doc(db, cribChildPath(crib.cribId, "critters", home)))).exists()) {
      return { kind: "chosen", crib };
    }
  }

  return { kind: "unsure", named: null, cribs };
};
