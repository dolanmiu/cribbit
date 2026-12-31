// @vitest-environment node
import { spawn } from "node:child_process";
import { afterEach, describe, expect, it, vi } from "vitest";

import { openInBrowser } from "./openInBrowser";

vi.mock("node:child_process", () => ({
  spawn: vi.fn(() => ({ on: vi.fn(), unref: vi.fn() })),
}));

const url = "https://punktown.example/connect?port=5123&state=abc";

afterEach(() => {
  vi.clearAllMocks();
});

describe("openInBrowser", () => {
  it.each([
    ["darwin", "open", [url]],
    ["linux", "xdg-open", [url]],
    ["win32", "rundll32", ["url.dll,FileProtocolHandler", url]],
  ] as const)("opens the address on %s without a shell", (platform, command, args) => {
    openInBrowser(url, platform);

    expect(spawn).toHaveBeenCalledWith(command, args, { detached: true, stdio: "ignore" });
  });

  it("never fails, since the address is on screen too", () => {
    vi.mocked(spawn).mockImplementationOnce(() => {
      throw new Error("ENOENT");
    });

    expect(() => openInBrowser(url, "linux")).not.toThrow();
  });
});
