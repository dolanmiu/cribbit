import type { Auth, User } from "firebase/auth";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createFirebaseAccounts, unnamed } from "./firebaseAccounts";

const authMocks = vi.hoisted(() => ({
  GoogleAuthProvider: Object.assign(
    // Made with `new`, which an arrow function can't be.
    vi.fn(class GoogleAuthProvider {}),
    {
      credentialFromResult: vi.fn(
        (result: { idToken?: string }): { idToken?: string } | null => result,
      ),
    },
  ),
  getIdTokenResult: vi.fn(async () => ({ claims: {} as Record<string, unknown> })),
  onAuthStateChanged: vi.fn(),
  reauthenticateWithPopup: vi.fn(async () => ({ idToken: "again" })),
  signInWithPopup: vi.fn(async (): Promise<{ idToken?: string }> => ({})),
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

  it("hands over Google's ID token, signing in afresh as whoever is signed in", async () => {
    const signedOut = { ...auth, currentUser: null } as unknown as Auth;
    const signedIn = { ...auth, currentUser: { uid: "u1" } } as unknown as Auth;

    authMocks.signInWithPopup.mockResolvedValueOnce({ idToken: "fresh" });
    expect(await createFirebaseAccounts(signedOut).googleIdToken()).toBe("fresh");
    expect(await createFirebaseAccounts(signedIn).googleIdToken()).toBe("again");
    expect(authMocks.reauthenticateWithPopup).toHaveBeenCalledWith(
      { uid: "u1" },
      expect.any(authMocks.GoogleAuthProvider),
    );
  });

  it("lets someone host only while a fresh token carries the hosted claim", async () => {
    const signedOut = { ...auth, currentUser: null } as unknown as Auth;
    const signedIn = { ...auth, currentUser: { uid: "u1" } } as unknown as Auth;

    expect(await createFirebaseAccounts(signedOut).mayHost()).toBe(false);
    expect(await createFirebaseAccounts(signedIn).mayHost()).toBe(false);
    expect(authMocks.getIdTokenResult).toHaveBeenCalledWith({ uid: "u1" }, true);

    authMocks.getIdTokenResult.mockResolvedValueOnce({ claims: { hosted: true } });
    expect(await createFirebaseAccounts(signedIn).mayHost()).toBe(true);
  });

  it("fails if Google signs in without an ID token", async () => {
    authMocks.signInWithPopup.mockResolvedValueOnce({});

    const signedOut = { ...auth, currentUser: null } as unknown as Auth;

    await expect(createFirebaseAccounts(signedOut).googleIdToken()).rejects.toThrow("ID token");
  });
});
