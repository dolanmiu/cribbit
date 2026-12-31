/** Where this browser keeps the crib someone last chose, one per person who signs in here. */
const keyFor = (uid: string): string => `punktown:crib:${uid}`;

/**
 * The crib this person last chose on this browser, so it opens again next
 * time rather than their own. Storage can be turned off or full, so a
 * failure only means it opens their own crib.
 */
export const rememberedCrib = (uid: string): string | null => {
  try {
    return window.localStorage.getItem(keyFor(uid));
  } catch {
    return null;
  }
};

/** Remembers the crib they chose, or with `null` forgets it so their own opens. */
export const rememberCrib = (uid: string, cribId: string | null): void => {
  try {
    if (cribId === null) {
      window.localStorage.removeItem(keyFor(uid));
    } else {
      window.localStorage.setItem(keyFor(uid), cribId);
    }
  } catch {
    // Nothing is lost but the choice, which only saves a click next time.
  }
};
