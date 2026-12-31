// @vitest-environment node
import { homedir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { readSettings } from "./settings";

describe("readSettings", () => {
  it("keeps its files where each platform keeps a user's settings", () => {
    expect(readSettings({}, "darwin").configDir).toBe(join(homedir(), ".config", "punktown"));
    expect(readSettings({ XDG_CONFIG_HOME: "/xdg" }, "linux").configDir).toBe("/xdg/punktown");
    expect(readSettings({ APPDATA: "C:\\Roaming" }, "win32").configDir).toBe(
      join("C:\\Roaming", "punktown"),
    );
  });

  it("signs in through the live web app unless told otherwise", () => {
    expect(readSettings({}, "linux").webUrl).toBe("https://cribbit-app.web.app");
    expect(
      readSettings({ PUNKTOWN_WEB_URL: "http://localhost:5173/", PUNKTOWN_CONFIG_DIR: "/tmp/c" }),
    ).toEqual({ webUrl: "http://localhost:5173", configDir: "/tmp/c" });
  });
});
