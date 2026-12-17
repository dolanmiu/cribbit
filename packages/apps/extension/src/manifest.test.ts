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

  it("asks for nothing beyond keeping state, waking now and then and saying who's waiting", () => {
    const manifest = manifestFor("https://cribbit-app.web.app");

    expect(manifest.permissions).toEqual(["alarms", "notifications", "storage"]);
    expect(manifest).not.toHaveProperty("host_permissions");
    expect(manifest.background).toEqual({ service_worker: "background.js", type: "module" });
  });
});
