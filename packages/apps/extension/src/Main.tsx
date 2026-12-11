import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { startFirebase } from "./firebase/extensionFirebase";
import { createChromeBackend } from "./popup/chromeBackend";
import { PopupApp } from "./popup/PopupApp";

import "./theme.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("The extension popup root element is missing.");
}

const firebase = startFirebase();

createRoot(rootElement).render(
  <StrictMode>
    {firebase === null ? (
      <main className="popup">
        <p className="crib-panel__note">This build has no Firebase settings to sign in with.</p>
      </main>
    ) : (
      <PopupApp backend={createChromeBackend(firebase)} />
    )}
  </StrictMode>,
);
