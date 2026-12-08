import { describe, expect, it, vi } from "vitest";

import { type ClaimsAuth, setHostingClaim } from "./hostingClaim";

const authWith = (claims?: Record<string, unknown>) => {
  const auth = {
    getUser: vi.fn(async () => ({ customClaims: claims })),
    getUserByEmail: vi.fn(async () => ({ uid: "found-1" })),
    setCustomUserClaims: vi.fn(async () => {}),
  } satisfies ClaimsAuth;

  return auth;
};

describe("setHostingClaim", () => {
  it("lets someone host, keeping the claims they already carry", async () => {
    const auth = authWith({ admin: true });

    await expect(setHostingClaim(auth, "uid-1", true)).resolves.toBe("uid-1");
    expect(auth.setCustomUserClaims).toHaveBeenCalledWith("uid-1", { admin: true, hosted: true });
  });

  it("takes hosting away, and clears the claims when it was the only one", async () => {
    const keeping = authWith({ admin: true, hosted: true });
    const clearing = authWith({ hosted: true });

    await setHostingClaim(keeping, "uid-1", false);
    await setHostingClaim(clearing, "uid-2", false);

    expect(keeping.setCustomUserClaims).toHaveBeenCalledWith("uid-1", { admin: true });
    expect(clearing.setCustomUserClaims).toHaveBeenCalledWith("uid-2", null);
  });

  it("finds the account by email address", async () => {
    const auth = authWith();

    await expect(setHostingClaim(auth, "pip@example.com", true)).resolves.toBe("found-1");
    expect(auth.setCustomUserClaims).toHaveBeenCalledWith("found-1", { hosted: true });
  });
});
