import { afterEach, describe, expect, it, vi } from "vitest";

import { createBrowserSignIn } from "./desktopApp";

const tauri = vi.hoisted(() => ({ invoke: vi.fn(), isTauri: vi.fn(() => false) }));

vi.mock("@tauri-apps/api/core", () => tauri);

afterEach(() => {
  vi.clearAllMocks();
});

describe("createBrowserSignIn", () => {
  it("asks the desktop app to sign in through the browser on the web app", async () => {
    tauri.invoke.mockResolvedValueOnce("google-id-token");

    const borrow = createBrowserSignIn("https://cribbit-app.web.app");

    await expect(borrow()).resolves.toBe("google-id-token");
    expect(tauri.invoke).toHaveBeenCalledWith("sign_in_through_browser", {
      webUrl: "https://cribbit-app.web.app",
    });
  });

  it("reopens the browser on the waiting sign-in rather than starting another", async () => {
    let settle: (token: string) => void = () => {};
    tauri.invoke.mockImplementation((command: string) =>
      command === "sign_in_through_browser"
        ? new Promise<string>((resolve) => (settle = resolve))
        : Promise.resolve(),
    );

    const borrow = createBrowserSignIn("https://cribbit-app.web.app");
    const first = borrow();
    const again = borrow();

    expect(tauri.invoke.mock.calls.map(([command]) => command)).toEqual([
      "sign_in_through_browser",
      "reopen_browser_sign_in",
    ]);

    settle("google-id-token");

    await expect(first).resolves.toBe("google-id-token");
    await expect(again).resolves.toBe("google-id-token");

    void borrow();

    expect(tauri.invoke).toHaveBeenLastCalledWith("sign_in_through_browser", {
      webUrl: "https://cribbit-app.web.app",
    });
  });
});
