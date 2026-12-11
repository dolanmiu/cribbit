import { connectFirestoreEmulator, getFirestore } from "firebase/firestore/lite";

import { startFirebase, usesEmulators, webUrl } from "../firebase/extensionFirebase";
import { startBackground } from "./startBackground";

// The extension's service worker. A build with no Firebase settings has nothing to sign in to.
const firebase = startFirebase();

if (firebase !== null) {
  const db = getFirestore(firebase.app);

  if (usesEmulators) {
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  startBackground({ auth: firebase.auth, db, webOrigin: new URL(webUrl).origin });
}
