/** Where the code of the sign-in under way is kept: for this browser session only. */
const codeKey = "signInCode";

/** Where the crib the popup shows, and the badge counts for, is kept. */
const cribKey = "cribId";

const stringOr = (value: unknown): string | null => (typeof value === "string" ? value : null);

/**
 * The code of the sign-in under way, which the popup holds and the
 * background checks the connect page's message against. It lives in session
 * storage, so a browser restart forgets any sign-in left unfinished.
 */
export const heldSignInCode = async (): Promise<string | null> => {
  return stringOr((await chrome.storage.session.get(codeKey))[codeKey]);
};

export const holdSignInCode = (code: string): Promise<void> => {
  return chrome.storage.session.set({ [codeKey]: code });
};

/** Spends the code once it has signed the extension in, so the same message can't again. */
export const forgetSignInCode = (): Promise<void> => {
  return chrome.storage.session.remove(codeKey);
};

/**
 * The crib last chosen in the popup. The background counts that crib's
 * waiting critters on the toolbar button, so the choice outlives the popup.
 */
export const chosenCrib = async (): Promise<string | null> => {
  return stringOr((await chrome.storage.local.get(cribKey))[cribKey]);
};

export const chooseCrib = (cribId: string): Promise<void> => {
  return chrome.storage.local.set({ [cribKey]: cribId });
};

/** Calls back whenever another crib is chosen, so the badge can count for it. */
export const watchChosenCrib = (onChange: () => void): void => {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && cribKey in changes) {
      onChange();
    }
  });
};
