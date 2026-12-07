import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { createFirebaseAccounts } from "./account/firebaseAccounts";
import { App } from "./App";
import { initializeFirebase } from "./services/firebase";

import "./theme.css";

const firebase = initializeFirebase();
const accounts = firebase === null ? null : createFirebaseAccounts(firebase.auth);

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("The web app root element is missing.");
}

createRoot(rootElement).render(
  <StrictMode>
    <App accounts={accounts} />
  </StrictMode>,
);
