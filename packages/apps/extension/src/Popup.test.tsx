import { afterEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";

vi.mock("react-dom/client", () => ({
  createRoot: vi.fn(() => ({ render: vi.fn() })),
}));

vi.mock("@cribbit/core", () => ({
  WorkspaceScene: () => null,
  WorkspaceShell: ({ children }: { children?: React.ReactNode }) => children,
}));

afterEach(() => {
  document.body.replaceChildren();
  vi.resetModules();
  vi.clearAllMocks();
});

describe("extension popup entry point", () => {
  it("mounts the workspace into the popup root", async () => {
    const rootElement = document.createElement("div");
    rootElement.id = "root";
    document.body.append(rootElement);

    await import("./Popup");

    expect(createRoot).toHaveBeenCalledWith(rootElement);
    expect(vi.mocked(createRoot).mock.results[0].value.render).toHaveBeenCalledOnce();
  });

  it("reports a missing popup root", async () => {
    await expect(import("./Popup")).rejects.toThrow("The extension popup root element is missing.");
  });
});
