import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { WorkspaceScene, WorkspaceShell } from "@cribbit/core";

import "@cribbit/core/globals.css";
import "@cribbit/core/workspace.css";
import "./popup.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("The extension popup root element is missing.");
}

createRoot(rootElement).render(
  <StrictMode>
    <WorkspaceShell>
      <WorkspaceScene />
    </WorkspaceShell>
  </StrictMode>,
);
