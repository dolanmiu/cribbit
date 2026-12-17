import { describe, expect, it } from "vitest";

import { cribChildPath, cribPath, invitePath, serverPath, userPath } from "./paths";

describe("paths", () => {
  it("builds top-level document paths", () => {
    expect(userPath("u1")).toBe("users/u1");
    expect(invitePath("c0de")).toBe("invites/c0de");
    expect(cribPath("crib1")).toBe("cribs/crib1");
    expect(serverPath("s1")).toBe("servers/s1");
  });

  it("builds a crib's collections and the documents in them", () => {
    expect(cribChildPath("crib1", "critters")).toBe("cribs/crib1/critters");
    expect(cribChildPath("crib1", "members", "u1")).toBe("cribs/crib1/members/u1");
    expect(cribChildPath("crib1", "leases", "pip")).toBe("cribs/crib1/leases/pip");
  });
});
