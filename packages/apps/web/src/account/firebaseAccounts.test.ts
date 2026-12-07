import type { Auth, User } from "firebase/auth";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createFirebaseAccounts, unnamed } from "./firebaseAccounts";

const authMocks = vi.hoisted(() => ({
  GoogleAuthProvider: vi.fn(function GoogleAuthProvider() {}),
  onAuthStateChanged: vi.fn(),
  signInWithPopup: vi.fn(async () => ({})),
  signOut: vi.fn(async () => {}),
}));

vi.mock("firebase/auth", () => authMocks);

const auth = { name: "auth" } as unknown as Auth;

afterEach(() => {
  vi.clearAllMocks();
});

describe("createFirebaseAccounts", () => {
  it("reports who Auth says is signed in, naming those Google left unnamed", () => {
    const stop = vi.fn();
    const seen: unknown[] = [];
    authMocks.onAuthStateChanged.mockImplementation(
      (_auth, onChange: (user: User | null) => void) => {
        onChange({ uid: "u1", displayName: "Pip", photoURL: "https://photo" } as User);
        onChange({ uid: "u2", displayName: "  ", photoURL: null } as User);
        onChange({ uid: "u3", displayName: null, photoURL: null } as User);
        onChange(null);
        return stop;
      },
    );

    const unwatch = createFirebaseAccounts(auth).watch((account) => seen.push(account));

    expect(unwatch).toBe(stop);
    expect(seen).toEqual([
      { uid: "u1", displayName: "Pip", photoUrl: "https://photo" },
      { uid: "u2", displayName: unnamed, photoUrl: null },
      { uid: "u3", displayName: unnamed, photoUrl: null },
      null,
    ]);
  });

  it("signs in with Google in a popup and signs out through Auth", async () => {
    const accounts = createFirebaseAccounts(auth);

    await accounts.signIn();
    await accounts.signOut();

    expect(authMocks.signInWithPopup).toHaveBeenCalledWith(
      auth,
      expect.any(authMocks.GoogleAuthProvider),
    );
    expect(authMocks.signOut).toHaveBeenCalledWith(auth);
  });
});
