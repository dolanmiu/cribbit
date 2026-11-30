import { afterEach, describe, expect, it, vi } from "vitest";

const firebaseMocks = vi.hoisted(() => ({
  getApps: vi.fn(),
  initializeApp: vi.fn(),
}));

vi.mock("firebase/app", () => firebaseMocks);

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

    expect(initializeFirebase()).toBe(app);
    expect(firebaseMocks.initializeApp).toHaveBeenCalledOnce();
  });

  it("reuses the existing Firebase app", async () => {
    for (const key of environmentKeys) {
      vi.stubEnv(key, "configured");
    }
    const app = { name: "existing-app" };
    firebaseMocks.getApps.mockReturnValue([app]);

    const { initializeFirebase } = await import("./firebase");

    expect(initializeFirebase()).toBe(app);
    expect(firebaseMocks.initializeApp).not.toHaveBeenCalled();
  });
});
