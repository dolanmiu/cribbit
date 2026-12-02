import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { IsometricRtsDemo } from "./IsometricRtsDemo";
import { initializeFirebase } from "./services/firebase";

import "@cribbit/core/globals.css";

initializeFirebase();

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("The web app root element is missing.");
}

createRoot(rootElement).render(
  <StrictMode>
    <IsometricRtsDemo />
  </StrictMode>,
);
