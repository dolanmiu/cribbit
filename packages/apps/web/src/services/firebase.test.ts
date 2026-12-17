import { afterEach, describe, expect, it, vi } from "vitest";

const firebaseMocks = vi.hoisted(() => ({
  getApps: vi.fn(),
  initializeApp: vi.fn(),
}));

const authMocks = vi.hoisted(() => ({
  getAuth: vi.fn((app: unknown) => ({ app })),
  connectAuthEmulator: vi.fn(),
}));

const firestoreMocks = vi.hoisted(() => ({
  getFirestore: vi.fn((app: unknown) => ({ app, kind: "firestore" })),
  connectFirestoreEmulator: vi.fn(),
}));

vi.mock("firebase/app", () => firebaseMocks);
vi.mock("firebase/auth", () => authMocks);
vi.mock("firebase/firestore", () => firestoreMocks);

const environmentKeys = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET",
  "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID",
];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();
});

describe("initializeFirebase", () => {
  it("does not initialize when no configuration is provided", async () => {
    const { initializeFirebase } = await import("./firebase");

    expect(initializeFirebase()).toBeNull();
    expect(firebaseMocks.getApps).not.toHaveBeenCalled();
    expect(firebaseMocks.initializeApp).not.toHaveBeenCalled();
  });

  it("does not initialize when all provided values are blank", async () => {
    for (const key of environmentKeys) {
      vi.stubEnv(key, "  ");
    }

    const { initializeFirebase } = await import("./firebase");

    expect(initializeFirebase()).toBeNull();
  });

  it("rejects a partial configuration", async () => {
    vi.stubEnv(environmentKeys[0], "configured");

    const { initializeFirebase } = await import("./firebase");

    expect(initializeFirebase).toThrow(
      "Firebase configuration is incomplete. Set every VITE_FIREBASE_* value.",
    );
  });

  it("initializes Firebase when complete configuration has no existing app", async () => {
    for (const key of environmentKeys) {
      vi.stubEnv(key, "configured");
    }
    const app = { name: "configured-app" };
    firebaseMocks.getApps.mockReturnValue([]);
    firebaseMocks.initializeApp.mockReturnValue(app);

    const { initializeFirebase } = await import("./firebase");

    expect(initializeFirebase()).toEqual({ app, auth: { app }, db: { app, kind: "firestore" } });
    expect(firebaseMocks.initializeApp).toHaveBeenCalledOnce();
    expect(authMocks.connectAuthEmulator).not.toHaveBeenCalled();
    expect(firestoreMocks.connectFirestoreEmulator).not.toHaveBeenCalled();
  });

  it("reuses the existing Firebase app", async () => {
    for (const key of environmentKeys) {
      vi.stubEnv(key, "configured");
    }
    const app = { name: "existing-app" };
    firebaseMocks.getApps.mockReturnValue([app]);

    const { initializeFirebase } = await import("./firebase");

    expect(initializeFirebase()?.app).toBe(app);
    expect(firebaseMocks.initializeApp).not.toHaveBeenCalled();
  });

  it("talks to the local emulators when asked to", async () => {
    for (const key of environmentKeys) {
      vi.stubEnv(key, "configured");
    }
    vi.stubEnv("VITE_FIREBASE_EMULATORS", "true");
    firebaseMocks.getApps.mockReturnValue([{ name: "existing-app" }]);

    const { initializeFirebase } = await import("./firebase");
    const services = initializeFirebase();

    expect(authMocks.connectAuthEmulator).toHaveBeenCalledWith(
      services?.auth,
      "http://127.0.0.1:9099",
      { disableWarnings: true },
    );
    expect(firestoreMocks.connectFirestoreEmulator).toHaveBeenCalledWith(
      services?.db,
      "127.0.0.1",
      8080,
    );
  });

  it("talks to the emulators where the build says they listen", async () => {
    for (const key of environmentKeys) {
      vi.stubEnv(key, "configured");
    }
    vi.stubEnv("VITE_FIREBASE_EMULATORS", "true");
    vi.stubEnv("VITE_FIREBASE_AUTH_EMULATOR_HOST", "127.0.0.1:9280");
    vi.stubEnv("VITE_FIRESTORE_EMULATOR_HOST", "127.0.0.1:8280");
    firebaseMocks.getApps.mockReturnValue([{ name: "existing-app" }]);

    const { initializeFirebase } = await import("./firebase");
    const services = initializeFirebase();

    expect(authMocks.connectAuthEmulator).toHaveBeenCalledWith(
      services?.auth,
      "http://127.0.0.1:9280",
      { disableWarnings: true },
    );
    expect(firestoreMocks.connectFirestoreEmulator).toHaveBeenCalledWith(
      services?.db,
      "127.0.0.1",
      8280,
    );
  });
});
