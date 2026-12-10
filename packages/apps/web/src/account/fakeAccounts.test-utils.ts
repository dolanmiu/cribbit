import { vi } from "vitest";

import type { Account, Accounts, SignInWindow } from "./account";

export const pip: Account = { uid: "u1", displayName: "Pip Meadows", photoUrl: null };

/**
 * Accounts the test drives by hand: `restore` plays Auth reporting a session,
 * and `signIn` waits until the test settles it, so every in-between state can
 * be looked at.
 */
export const createFakeAccounts = (signsInThrough: SignInWindow = "popup") => {
  let listener: ((account: Account | null) => void) | null = null;
  let settle: { resolve: () => void; reject: (error: unknown) => void } | null = null;

  const accounts: Accounts = {
    signsInThrough,
    watch: vi.fn((onChange: (account: Account | null) => void) => {
      listener = onChange;
      return () => {
        listener = null;
      };
    }),
    signIn: vi.fn(
      () =>
        new Promise<void>((resolve, reject) => {
          settle = { resolve, reject };
        }),
    ),
    signOut: vi.fn(async () => {
      listener?.(null);
    }),
    googleIdToken: vi.fn(async () => "google-id-token"),
    mayHost: vi.fn(async () => false),
  };

  return {
    accounts,
    restore(account: Account | null) {
      listener?.(account);
    },
    finishSignIn(account: Account) {
      listener?.(account);
      settle?.resolve();
    },
    failSignIn(code: string) {
      settle?.reject(Object.assign(new Error(code), { code }));
    },
  };
};
