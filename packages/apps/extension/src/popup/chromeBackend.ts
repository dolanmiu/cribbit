import { onAuthStateChanged, signOut } from "firebase/auth/web-extension";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

import {
  answerQuestion,
  createTaskWrites,
  listCribs,
  watchRunningCrib,
} from "@punktown/crib/firestore";

import { showWaiting } from "../chrome/badge";
import { chooseCrib, chosenCrib, heldSignInCode, holdSignInCode } from "../chrome/extensionStorage";
import { type ExtensionFirebase, usesEmulators, webUrl } from "../firebase/extensionFirebase";
import { connectPageFor, newSignInCode } from "../signIn/signInRequest";
import type { PopupBackend } from "./popupBackend";

/**
 * The popup's backend over Firebase and Chrome. The popup reads the crib with
 * the full Firestore, live, as the meadow does, and writes tasks, answers and
 * reviews through the same `@punktown/crib` writes, so the rules see the same
 * writes from every surface.
 */
export const createChromeBackend = ({ app, auth }: ExtensionFirebase): PopupBackend => {
  const db = getFirestore(app);

  if (usesEmulators) {
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  const tasks = createTaskWrites(db);

  return {
    watchAccount: (onChange) =>
      onAuthStateChanged(auth, (user) => onChange(user === null ? null : { uid: user.uid })),
    // A sign-in already under way keeps its code, so its tab, if still open, still works.
    signIn: async () => {
      const code = (await heldSignInCode()) ?? newSignInCode();

      await holdSignInCode(code);
      await chrome.tabs.create({ url: connectPageFor(webUrl, chrome.runtime.id, code) });
    },
    signOut: async () => {
      await signOut(auth);
      showWaiting(0);
    },
    listCribs: (uid) => listCribs(db, uid),
    chosenCrib,
    chooseCrib,
    watchCrib: (cribId, onChange, onError) => watchRunningCrib(db, cribId, onChange, onError),
    queueTask: (cribId, task) => tasks.queue(cribId, task),
    reviewTask: (cribId, taskId, reviewing) => tasks.review(cribId, taskId, reviewing),
    answerQuestion: (cribId, critterId, questionId, answer, uid) =>
      answerQuestion(db, cribId, critterId, questionId, answer, uid),
    showWaiting,
    openMeadow: () => {
      void chrome.tabs.create({ url: webUrl });
    },
  };
};
