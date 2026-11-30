import "@cribbit/core/workspace.css";
import "./popup.css";

import { StrictMode } from "react";
import { WorkspaceScene, WorkspaceShell } from "@cribbit/core";
import { createRoot } from "react-dom/client";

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
