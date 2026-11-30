import { afterEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";

vi.mock("react-dom/client", () => ({
  createRoot: vi.fn(() => ({ render: vi.fn() })),
}));

vi.mock("@cribbit/core", () => ({
  WorkspaceScene: () => null,
  WorkspaceShell: ({ children }: { children?: React.ReactNode }) => children,
}));

vi.mock("./services/firebase", () => ({
  initializeFirebase: vi.fn(),
}));

afterEach(() => {
  document.body.replaceChildren();
  vi.resetModules();
  vi.clearAllMocks();
});

describe("web app entry point", () => {
  it("initializes Firebase and mounts the workspace", async () => {
    const rootElement = document.createElement("div");
    rootElement.id = "root";
    document.body.append(rootElement);
    const { initializeFirebase } = await import("./services/firebase");

    await import("./Main");

    expect(initializeFirebase).toHaveBeenCalledOnce();
    expect(createRoot).toHaveBeenCalledWith(rootElement);
    expect(vi.mocked(createRoot).mock.results[0].value.render).toHaveBeenCalledOnce();
  });

  it("reports a missing web app root", async () => {
    await expect(import("./Main")).rejects.toThrow("The web app root element is missing.");
  });
});
