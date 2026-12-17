import { type Auth, GoogleAuthProvider, signInWithCredential } from "firebase/auth/web-extension";
import type { Firestore } from "firebase/firestore/lite";

import { waitingCount, waitingOn } from "@cribbit/crib";

import { showWaiting } from "../chrome/badge";
import {
  chosenCrib,
  forgetSignInCode,
  heldSignInCode,
  watchChosenCrib,
} from "../chrome/extensionStorage";
import { openOnClick, tellWaiting } from "../chrome/notifications";
import { readAskingCrib } from "./readAskingCrib";
import { takeSignIn } from "./takeSignIn";

type Background = {
  readonly auth: Auth;
  readonly db: Firestore;
  /** The web app, whose own site is the one whose connect page may sign the extension in. */
  readonly webUrl: string;
};

/** The alarm that wakes the background to count who's waiting. */
const lookInAlarm = "look-in";

/**
 * Starts the extension's background: it takes the sign-in the web app's
 * connect page hands it, keeps the toolbar button's count of critters
 * waiting on someone, and tells of each new thing they wait on with a
 * notification. It looks again every minute, which is as often as Chrome
 * lets an alarm wake an extension, whenever another crib is chosen, and as
 * soon as someone signs in. Chrome may stop the background between events,
 * so every listener is added at once, as it starts.
 */
export const startBackground = ({ auth, db, webUrl }: Background): void => {
  const webOrigin = new URL(webUrl).origin;
  const lookIn = async (): Promise<void> => {
    await auth.authStateReady();
    const chosen = await chosenCrib();
    const cribId = auth.currentUser === null ? null : chosen;
    const crib = cribId === null ? null : await readAskingCrib(db, cribId);
    const nowMs = Date.now();

    showWaiting(crib === null ? 0 : waitingCount(crib, nowMs));
    await tellWaiting(cribId, crib === null ? [] : waitingOn(crib, nowMs));
  };
  // One look at a time, so two at once never both tell of the same thing.
  let looking = Promise.resolve();
  // A look that fails, offline say, leaves things as they were until the next one.
  const lookInQuietly = (): void => {
    looking = looking.then(lookIn).catch(() => undefined);
  };

  chrome.runtime.onMessageExternal.addListener((message, sender, reply) => {
    void takeSignIn(message, sender.origin, {
      webOrigin,
      heldCode: heldSignInCode,
      forgetCode: forgetSignInCode,
      signIn: async (idToken) => {
        await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
      },
    }).then((answer) => {
      reply(answer);

      if (answer.signedIn) {
        lookInQuietly();
      }
    });

    // Chrome holds the page's message open for an answer only if the listener says one is coming.
    return true;
  });

  chrome.alarms.onAlarm.addListener(({ name }) => {
    if (name === lookInAlarm) {
      lookInQuietly();
    }
  });

  watchChosenCrib(lookInQuietly);
  openOnClick(webUrl);

  void chrome.alarms.get(lookInAlarm).then(async (alarm) => {
    if (alarm === undefined) {
      await chrome.alarms.create(lookInAlarm, { periodInMinutes: 1 });
    }
  });
  lookInQuietly();
};
