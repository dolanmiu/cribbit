import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WorkspaceShell } from "./WorkspaceShell";

describe("WorkspaceShell", () => {
  it("shows a consistent accessible workspace frame and its content", () => {
    render(
      <WorkspaceShell>
        <button type="button">Open workspace</button>
      </WorkspaceShell>
    );

    expect(
      screen.getByRole("heading", { name: "Your agents, at home." })
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Ready to work");
    expect(
      screen.getByRole("button", { name: "Open workspace" })
    ).toBeInTheDocument();
  });

  it("announces when the workspace is still connecting", () => {
    render(<WorkspaceShell status="connecting" />);

    expect(screen.getByRole("status")).toHaveTextContent("Connecting");
  });
});
