import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SceneBoundary } from "./SceneBoundary";

import "@testing-library/jest-dom/vitest";

/** A scene whose canvas couldn't get WebGL, as three.js says when it can't. */
const BrokenScene = (): never => {
  throw new Error("Error creating WebGL context.");
};

describe("SceneBoundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the scene while it draws", () => {
    render(
      <SceneBoundary fallback={<p>No meadow</p>}>
        <canvas aria-label="Meadow" />
      </SceneBoundary>,
    );

    expect(screen.getByLabelText("Meadow")).toBeInTheDocument();
    expect(screen.queryByText("No meadow")).not.toBeInTheDocument();
  });

  it("keeps the page around a scene that can't be drawn", () => {
    // React reports the error it caught; that's expected here.
    vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <main>
        <h1>Sign in</h1>
        <SceneBoundary fallback={<p>No meadow</p>}>
          <BrokenScene />
        </SceneBoundary>
      </main>,
    );

    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByText("No meadow")).toBeInTheDocument();
  });

  it("leaves nothing in the scene's place unless told what to show", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <div data-testid="backdrop">
        <SceneBoundary>
          <BrokenScene />
        </SceneBoundary>
      </div>,
    );

    expect(screen.getByTestId("backdrop")).toBeEmptyDOMElement();
  });
});
