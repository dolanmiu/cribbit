import { describe, expect, it } from "vitest";

import { serverConfigFrom } from "./firebaseConfig";

const complete = {
  VITE_FIREBASE_API_KEY: "key",
  VITE_FIREBASE_AUTH_DOMAIN: "punktown.example",
  VITE_FIREBASE_PROJECT_ID: "demo-punktown",
  VITE_FIREBASE_STORAGE_BUCKET: "bucket",
  VITE_FIREBASE_MESSAGING_SENDER_ID: "sender",
  VITE_FIREBASE_APP_ID: "app",
};

describe("serverConfigFrom", () => {
  it("reads the project the web app and terminal use, and whether it's the emulators", () => {
    expect(serverConfigFrom({ ...complete, VITE_FIREBASE_EMULATORS: "true" })).toEqual({
      firebase: {
        apiKey: "key",
        authDomain: "punktown.example",
        projectId: "demo-punktown",
        storageBucket: "bucket",
        messagingSenderId: "sender",
        appId: "app",
      },
      emulators: { auth: "127.0.0.1:9099", firestore: "127.0.0.1:8080" },
    });
    expect(serverConfigFrom(complete).emulators).toBeNull();
  });

  it("finds the emulators where the Firebase SDKs' own variables say", () => {
    expect(
      serverConfigFrom({
        ...complete,
        VITE_FIREBASE_EMULATORS: "true",
        FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9299",
        FIRESTORE_EMULATOR_HOST: "127.0.0.1:8180",
      }).emulators,
    ).toEqual({ auth: "127.0.0.1:9299", firestore: "127.0.0.1:8180" });
  });

  it("refuses to start without the whole config, naming what's missing", () => {
    expect(() =>
      serverConfigFrom({
        ...complete,
        VITE_FIREBASE_API_KEY: " ",
        VITE_FIREBASE_APP_ID: undefined,
      }),
    ).toThrow("Missing Firebase config: VITE_FIREBASE_API_KEY, VITE_FIREBASE_APP_ID.");
  });
});
