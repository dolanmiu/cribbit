import { afterEach, describe, expect, it, vi } from "vitest";

import { webAddress } from "./webAddress";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("webAddress", () => {
  it("is the page's own origin in a browser", () => {
    expect(webAddress("https://cribbit-app.web.app")).toBe("https://cribbit-app.web.app");
  });

  it("is the web app's address the desktop build names, whatever its window's own", () => {
    vi.stubEnv("VITE_PUNKTOWN_WEB_URL", " https://cribbit-app.web.app/ ");

    expect(webAddress("tauri://localhost")).toBe("https://cribbit-app.web.app");
  });
});
