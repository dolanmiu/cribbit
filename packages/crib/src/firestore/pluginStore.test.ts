import { afterEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createPluginStore, type StoredPlugin } from "./pluginStore";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const linear = { id: "p1", name: "Linear", url: "https://mcp.linear.app/mcp" };

describe("createPluginStore", () => {
  it("adds a plugin as the player, stamped by the server, and follows the list", async () => {
    const store = createPluginStore(db);
    const seen: (readonly StoredPlugin[])[] = [];
    const stop = store.watch("crib-1", (plugins) => seen.push(plugins), vi.fn());

    await store.add("crib-1", "uid-1", linear);

    expect(firestore.docs.get("cribs/crib-1/plugins/p1")).toMatchObject({
      name: "Linear",
      url: "https://mcp.linear.app/mcp",
      addedBy: "uid-1",
    });
    expect(seen.at(-1)).toEqual([{ ...linear, addedAtMs: firestore.stampedAt }]);

    await store.remove("crib-1", "p1");

    expect(seen.at(-1)).toEqual([]);
    stop();
  });
});
