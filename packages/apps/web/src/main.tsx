import "@cribbit/core/workspace.css";

import { WorkspaceScene, WorkspaceShell } from "@cribbit/core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { initializeFirebase } from "./services/firebase";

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
