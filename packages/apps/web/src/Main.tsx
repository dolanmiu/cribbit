import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { createFirebaseAccounts } from "./account/firebaseAccounts";
import { App } from "./App";
import { createFirestoreCribStore } from "./crib/firestore/firestoreCribStore";
import { createBrowserSignIn, inDesktopApp } from "./desktop/desktopApp";
import { createDesktopComputer } from "./desktop/desktopComputer";
import { createFirestorePeople } from "./people/firestorePeople";
import { initializeFirebase } from "./services/firebase";
import { webAddress } from "./services/webAddress";

import "./theme.css";

const firebase = initializeFirebase();
const backend =
  firebase === null
    ? null
    : {
        accounts: createFirebaseAccounts(
          firebase.auth,
          inDesktopApp() ? createBrowserSignIn(webAddress()) : undefined,
        ),
        cribs: createFirestoreCribStore(firebase.db),
        people: createFirestorePeople(firebase.db),
        computer: inDesktopApp() ? createDesktopComputer(firebase.db) : null,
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
