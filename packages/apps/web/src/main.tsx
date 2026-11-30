import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { WorkspaceScene, WorkspaceShell } from "@cribbit/core";

import { initializeFirebase } from "./services/firebase";

import "@cribbit/core/workspace.css";

initializeFirebase();

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("The web app root element is missing.");
}

createRoot(rootElement).render(
  <StrictMode>
    <WorkspaceShell>
      <WorkspaceScene />
    </WorkspaceShell>
  </StrictMode>,
);
