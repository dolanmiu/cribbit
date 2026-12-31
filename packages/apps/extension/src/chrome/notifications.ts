import { questionOfKey, type Waiting } from "@punktown/crib";
import type { PermissionAnswer } from "@punktown/models";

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

/** Each answer's button, in the popup's and the meadow's words. */
const answerLabels: Readonly<Record<PermissionAnswer, string>> = {
  once: "Allow once",
  always: "Always allow",
  no: "Don't allow",
};

/** What waits, with the answers its notification offers as buttons, if any. */
export type Telling = Waiting & { readonly answers: readonly PermissionAnswer[] };

const notify = ({ key, title, body, answers }: Telling): void => {
  void chrome.notifications.create(key, {
    type: "basic",
    iconUrl: chrome.runtime.getURL("icons/icon-128.png"),
    title,
    message: body,
    ...(answers.length > 0 && {
      buttons: answers.map((answer) => ({ title: answerLabels[answer] })),
    }),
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
  waiting: readonly Telling[],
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
 * Opens the popup, where the question can be answered or the work looked
 * over, and the web app where Chrome won't open the popup, as when no browser
 * window is in front.
 */
const openPopup = (webUrl: string): void => {
  chrome.action.openPopup().catch(() => chrome.tabs.create({ url: webUrl }));
};

/** Opens the popup on a notification's crib when someone clicks it. */
export const openOnClick = (webUrl: string): void => {
  chrome.notifications.onClicked.addListener((key) => {
    takeAway(key);
    openPopup(webUrl);
  });
};

/** Says which question of which crib a pressed button answers, and how. */
export type ButtonAnswer = (
  where: { readonly cribId: string; readonly critterId: string; readonly questionId: string },
  button: number,
) => Promise<void>;

/**
 * Answers a critter's question with the button pressed on its notification,
 * so an agent waiting on a yes carries on without anyone opening anything.
 * The crib is the one last told of, kept in session storage, since Chrome
 * may have stopped the background since. If the answer can't be given here,
 * signed out or offline, the popup opens to answer it there.
 */
export const answerOnButton = (webUrl: string, answer: ButtonAnswer): void => {
  chrome.notifications.onButtonClicked.addListener((key, button) => {
    const asked = questionOfKey(key);

    takeAway(key);
    void chrome.storage.session
      .get(toldKey)
      .then(async (stored) => {
        const cribId = toldFrom(stored[toldKey])?.cribId ?? null;

        if (asked === null || cribId === null) {
          throw new Error("Nothing here to answer.");
        }

        await answer({ cribId, ...asked }, button);
      })
      .catch(() => openPopup(webUrl));
  });
};
