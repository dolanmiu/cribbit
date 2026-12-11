import { type Auth, GoogleAuthProvider, signInWithCredential } from "firebase/auth/web-extension";
import type { Firestore } from "firebase/firestore/lite";

import { waitingCount } from "@cribbit/crib";

import { showWaiting } from "../chrome/badge";
import {
  chosenCrib,
  forgetSignInCode,
  heldSignInCode,
  watchChosenCrib,
} from "../chrome/extensionStorage";
import { readAskingCrib } from "./readAskingCrib";
import { takeSignIn } from "./takeSignIn";

type Background = {
  readonly auth: Auth;
  readonly db: Firestore;
  /** The web app's origin, the one site whose connect page may sign the extension in. */
  readonly webOrigin: string;
};

/** The alarm that wakes the background to count who's waiting. */
const lookInAlarm = "look-in";

/**
 * Starts the extension's background: it takes the sign-in the web app's
 * connect page hands it, and keeps the toolbar button's count of critters
 * waiting on someone. It counts again every minute, which is as often as
 * Chrome lets an alarm wake an extension, whenever another crib is chosen,
 * and as soon as someone signs in. Chrome may stop the background between
 * events, so every listener is added at once, as it starts.
 */
export const startBackground = ({ auth, db, webOrigin }: Background): void => {
  const lookIn = async (): Promise<void> => {
    await auth.authStateReady();
    const cribId = await chosenCrib();

    showWaiting(
      auth.currentUser === null || cribId === null
        ? 0
        : waitingCount(await readAskingCrib(db, cribId), Date.now()),
    );
  };
  // A look that fails, offline say, leaves the count as it was until the next one.
  const lookInQuietly = (): void => {
    lookIn().catch(() => undefined);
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

  void chrome.alarms.get(lookInAlarm).then(async (alarm) => {
    if (alarm === undefined) {
      await chrome.alarms.create(lookInAlarm, { periodInMinutes: 1 });
    }
  });
  lookInQuietly();
};
