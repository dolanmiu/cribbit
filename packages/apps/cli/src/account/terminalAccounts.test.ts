// @vitest-environment node
import type { Auth } from "firebase/auth";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createTerminalAccounts } from "./terminalAccounts";

const authMocks = vi.hoisted(() => ({
  GoogleAuthProvider: { credential: vi.fn((idToken: string) => ({ idToken })) },
  signInWithCredential: vi.fn(),
}));

vi.mock("firebase/auth", () => authMocks);

const authWith = (currentUser: unknown): Auth => {
  return { currentUser, authStateReady: vi.fn(async () => {}) } as unknown as Auth;
};

afterEach(() => {
  vi.clearAllMocks();
});

describe("createTerminalAccounts", () => {
  it("restores whoever the last run left signed in, naming those Google left unnamed", async () => {
    expect(await createTerminalAccounts(authWith(null)).restore()).toBeNull();
    expect(
      await createTerminalAccounts(authWith({ uid: "u1", displayName: "Pip" })).restore(),
    ).toEqual({ uid: "u1", displayName: "Pip" });
    expect(
      await createTerminalAccounts(authWith({ uid: "u2", displayName: " " })).restore(),
    ).toEqual({ uid: "u2", displayName: "Someone" });
  });

  it("signs in with the Google ID token the web app handed over", async () => {
    const auth = authWith(null);
    const accounts = createTerminalAccounts(auth);
    authMocks.signInWithCredential.mockResolvedValueOnce({
      user: { uid: "u1", displayName: "Pip" },
    });

    expect(await accounts.signInWithGoogle("google-id-token")).toEqual({
      uid: "u1",
      displayName: "Pip",
    });
    expect(authMocks.signInWithCredential).toHaveBeenCalledWith(auth, {
      idToken: "google-id-token",
    });
  });
});
