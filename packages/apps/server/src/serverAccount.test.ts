import { describe, expect, it } from "vitest";

import { runnerSettings } from "@punktown/models";

import { serverAccount, serverRunner } from "./serverAccount";

describe("serverRunner", () => {
  it("runs a hosted crib's critters with no home, a fresh runner for each crib", () => {
    const first = serverRunner();

    expect(first).toMatchObject({
      uid: serverAccount.uid,
      displayName: "PunkTown",
      kind: "server",
      home: null,
      capacity: runnerSettings.serverCapacity,
    });
    expect(serverRunner().id).not.toBe(first.id);
  });
});
