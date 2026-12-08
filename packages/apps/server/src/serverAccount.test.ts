import { describe, expect, it } from "vitest";

import { runnerSettings } from "@cribbit/models";

import { serverAccount, serverRunner } from "./serverAccount";

describe("serverRunner", () => {
  it("runs a hosted crib's critters with no home, a fresh runner for each crib", () => {
    const first = serverRunner();

    expect(first).toMatchObject({
      uid: serverAccount.uid,
      displayName: "Cribbit",
      kind: "server",
      home: null,
      capacity: runnerSettings.serverCapacity,
    });
    expect(serverRunner().id).not.toBe(first.id);
  });
});
