import { describe, expect, it } from "vitest";

import { manifestFor } from "./manifest";

describe("manifestFor", () => {
  it("lets only the web app's own site message the extension", () => {
    const manifest = manifestFor("https://cribbit-app.web.app/some/page");

    expect(manifest.externally_connectable).toEqual({
      matches: ["https://cribbit-app.web.app/*"],
    });
  });

  it("keeps a development web app's port, so a local sign-in reaches it", () => {
    expect(manifestFor("http://127.0.0.1:5173").externally_connectable?.matches).toEqual([
      "http://127.0.0.1:5173/*",
    ]);
  });

  it("asks for nothing beyond keeping state and waking now and then", () => {
    const manifest = manifestFor("https://cribbit-app.web.app");

    expect(manifest.permissions).toEqual(["alarms", "storage"]);
    expect(manifest).not.toHaveProperty("host_permissions");
    expect(manifest.background).toEqual({ service_worker: "background.js", type: "module" });
  });
});
