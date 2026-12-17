import type { Auth } from "firebase/auth/web-extension";
import { signInWithCredential } from "firebase/auth/web-extension";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "@cribbit/crib/testing/fakeFirestore";
import { seedCrib } from "@cribbit/crib/testing/seedCrib";

import { fakeChrome } from "../chrome/fakeChrome.test-utils";
import { startBackground } from "./startBackground";

vi.mock(
  "firebase/firestore/lite",
  async () => (await import("@cribbit/crib/testing/fakeFirestore")).firestore.module,
);

vi.mock("firebase/auth/web-extension", () => ({
  signInWithCredential: vi.fn(async () => ({})),
  GoogleAuthProvider: { credential: (idToken: string) => ({ idToken }) },
}));

const webOrigin = "https://cribbit-app.web.app";
const code = "a1b2c3d4e5f6a1b2c3d4e5f6";

/** Signed in as Pip, or nobody. */
const authAs = (uid: string | null) =>
  ({ authStateReady: async () => {}, currentUser: uid === null ? null : { uid } }) as Auth;

/** The sample crib, with Clover asking from a terminal that beat just now. */
const seedAskingCrib = (): void => {
  seedCrib();
  const clover = "cribs/crib-1/critters/clover";
  const now = { toMillis: () => Date.now() };

  firestore.docs.set(clover, {
    ...firestore.docs.get(clover),
    question: {
      id: "q1",
      action: "Run npm test",
      detail: null,
      canOnce: true,
      canAlways: false,
      answer: null,
    },
  });
  firestore.docs.set("cribs/crib-1/leases/clover", { runner: "terminal" });
  firestore.docs.set("cribs/crib-1/runners/terminal", {
    uid: "pip-uid",
    displayName: "Pip",
    kind: "terminal",
    home: "checkout",
    capacity: 1,
    startedAt: now,
    heartbeatAt: now,
  });
};

beforeEach(seedAskingCrib);

afterEach(() => {
  resetFirestore();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("startBackground", () => {
  it("signs in with the token the web app sends for the code it holds", async () => {
    const chrome = fakeChrome({ session: { signInCode: code }, local: { cribId: "crib-1" } });
    startBackground({ auth: authAs("pip-uid"), db: db as never, webOrigin });
    const reply = vi.fn();

    const waits = chrome.runtime.onMessageExternal.send(
      { kind: "cribbit-sign-in", state: code, idToken: "google-id-token" },
      { origin: webOrigin },
      reply,
    );

    expect(waits).toBe(true);
    await vi.waitFor(() => expect(reply).toHaveBeenCalledWith({ signedIn: true }));
    expect(signInWithCredential).toHaveBeenCalledWith(expect.anything(), {
      idToken: "google-id-token",
    });
    expect(chrome.stored.session()).toEqual({});
  });

  it("turns down a sign-in from another site, and signs nobody in", async () => {
    const chrome = fakeChrome({ session: { signInCode: code } });
    startBackground({ auth: authAs(null), db: db as never, webOrigin });
    const reply = vi.fn();

    chrome.runtime.onMessageExternal.send(
      { kind: "cribbit-sign-in", state: code, idToken: "google-id-token" },
      { origin: "https://elsewhere.example" },
      reply,
    );

    await vi.waitFor(() => expect(reply).toHaveBeenCalledWith({ signedIn: false }));
    expect(signInWithCredential).not.toHaveBeenCalled();
    expect(chrome.stored.session()).toEqual({ signInCode: code });
  });

  it("counts the critters waiting on someone, as it starts and each time the alarm rings", async () => {
    const chrome = fakeChrome({ local: { cribId: "crib-1" } });
    startBackground({ auth: authAs("pip-uid"), db: db as never, webOrigin });

    await vi.waitFor(() => expect(chrome.badge()).toBe("1"));
    expect(chrome.alarms.create).toHaveBeenCalledWith("look-in", { periodInMinutes: 1 });

    firestore.docs.delete("cribs/crib-1/leases/clover");
    chrome.alarms.onAlarm.send({ name: "look-in" });

    await vi.waitFor(() => expect(chrome.badge()).toBe(""));
  });

  it("counts a critter whose finished work nobody has looked over", async () => {
    const tidy = "cribs/crib-1/tasks/tidy";
    const chrome = fakeChrome({ local: { cribId: "crib-1" } });

    firestore.docs.delete("cribs/crib-1/leases/clover");
    firestore.docs.set(tidy, {
      ...firestore.docs.get(tidy),
      state: "done",
      report: "Tidied it.",
    });
    startBackground({ auth: authAs("pip-uid"), db: db as never, webOrigin });

    await vi.waitFor(() => expect(chrome.badge()).toBe("1"));

    firestore.docs.set(tidy, {
      ...firestore.docs.get(tidy),
      review: { verdict: "accepted", by: "pip-uid", at: { toMillis: () => Date.now() } },
    });
    chrome.alarms.onAlarm.send({ name: "look-in" });

    await vi.waitFor(() => expect(chrome.badge()).toBe(""));
  });

  it("counts again for whichever crib is chosen, and shows nothing signed out", async () => {
    const chrome = fakeChrome();
    startBackground({ auth: authAs(null), db: db as never, webOrigin });

    await vi.waitFor(() => expect(chrome.action.setBadgeText).toHaveBeenCalled());
    expect(chrome.badge()).toBe("");
    expect(chrome.alarms.create).toHaveBeenCalledOnce();

    chrome.storage.onChanged.send({ cribId: { newValue: "crib-1" } }, "local");

    await vi.waitFor(() => expect(chrome.action.setBadgeText).toHaveBeenCalledTimes(2));
    expect(chrome.badge()).toBe("");
  });
});
