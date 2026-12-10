import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { createFirebaseAccounts } from "./account/firebaseAccounts";
import { App } from "./App";
import { createFirestoreCribStore } from "./crib/firestore/firestoreCribStore";
import { createFirestorePeople } from "./people/firestorePeople";
import { initializeFirebase } from "./services/firebase";

import "./theme.css";

const firebase = initializeFirebase();
const backend =
  firebase === null
    ? null
    : {
        accounts: createFirebaseAccounts(firebase.auth),
        cribs: createFirestoreCribStore(firebase.db),
        people: createFirestorePeople(firebase.db),
      };

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("The web app root element is missing.");
}

createRoot(rootElement).render(
  <StrictMode>
    <App backend={backend} />
  </StrictMode>,
);
