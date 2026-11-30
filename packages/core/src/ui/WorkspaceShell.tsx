import type { PropsWithChildren } from "react";

/** A closed set keeps shared status labels consistent across every surface. */
export type WorkspaceStatus = "ready" | "connecting";

/** Keeps the shared shell configurable without tying callers to app-specific state. */
export interface WorkspaceShellProps extends PropsWithChildren {
  status?: WorkspaceStatus;
}

/**
 * Shares the core workspace framing so each app can focus on its own platform
 * while retaining a familiar, accessible identity.
 */
export function WorkspaceShell({
  children,
  status = "ready"
}: WorkspaceShellProps) {
  const statusLabel = status === "ready" ? "Ready to work" : "Connecting";

  return (
    <div className="workspace">
      <header className="workspace__header">
        <h1 className="workspace__brand">cribbit</h1>
        <span className="workspace__status" role="status">
          {statusLabel}
        </span>
      </header>
      <main className="workspace__main">
        <section className="workspace__intro" aria-labelledby="workspace-title">
          <h2 id="workspace-title">Your agents, at home.</h2>
          <p>A calmer place to keep up with what your agents are working on.</p>
        </section>
        {children}
      </main>
    </div>
  );
}
