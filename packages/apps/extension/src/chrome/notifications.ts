import type { Waiting } from "@cribbit/crib";

/** Where what the background has told of is kept: for this browser session only. */
const toldKey = "told";

/** The crib whose waits were last told of, and which of them still are. */
type Told = { readonly cribId: string | null; readonly keys: readonly string[] };

const toldFrom = (value: unknown): Told | null => {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const { cribId, keys } = value as Partial<Told>;

  return (typeof cribId === "string" || cribId === null) &&
    Array.isArray(keys) &&
    keys.every((key) => typeof key === "string")
    ? { cribId, keys }
    : null;
};

const notify = ({ key, title, body }: Waiting): void => {
  void chrome.notifications.create(key, {
    type: "basic",
    iconUrl: chrome.runtime.getURL("icons/icon-128.png"),
    title,
    message: body,
  });
};

const takeAway = (key: string): void => {
  void chrome.notifications.clear(key);
};

/**
 * Tells of each thing a critter of `cribId` starts waiting on with a
 * notification of its own, so nobody has to watch the toolbar to notice, and
 * takes it away once it's over, wherever it was answered. What already waits
 * when a crib is first looked at in a browser session, or chosen, is left to
 * the badge: unreviewed work can wait for days, and isn't news each time the
 * browser starts. What's been told is kept in session storage, since Chrome
 * may stop the background between looks.
 */
export const tellWaiting = async (
  cribId: string | null,
  waiting: readonly Waiting[],
): Promise<void> => {
  const told = toldFrom((await chrome.storage.session.get(toldKey))[toldKey]);
  const keys = waiting.map(({ key }) => key);

  if (told?.cribId === cribId) {
    waiting.filter(({ key }) => !told.keys.includes(key)).forEach(notify);
    told.keys.filter((key) => !keys.includes(key)).forEach(takeAway);
  } else {
    told?.keys.forEach(takeAway);
  }

  await chrome.storage.session.set({ [toldKey]: { cribId, keys } satisfies Told });
};

/**
 * Opens the popup on a notification's crib when someone clicks it, where the
 * question can be answered or the work looked over, and the web app where
 * Chrome won't open the popup, as when no browser window is in front.
 */
export const openOnClick = (webUrl: string): void => {
  chrome.notifications.onClicked.addListener((key) => {
    takeAway(key);
    chrome.action.openPopup().catch(() => chrome.tabs.create({ url: webUrl }));
  });
};
