import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("react-dom/client", () => ({
  createRoot: vi.fn(() => ({ render: vi.fn() })),
}));

vi.mock("./App", () => ({
  App: () => null,
}));

vi.mock("./services/firebase", () => ({
  initializeFirebase: vi.fn(() => null),
}));

vi.mock("./account/firebaseAccounts", () => ({
  createFirebaseAccounts: vi.fn(() => ({ name: "accounts" })),
}));

vi.mock("./crib/firestore/firestoreCribStore", () => ({
  createFirestoreCribStore: vi.fn(() => ({ name: "cribs" })),
}));

vi.mock("./desktop/desktopApp", () => ({
  inDesktopApp: vi.fn(() => false),
  createBrowserSignIn: vi.fn(() => "sign in through the browser"),
}));

afterEach(() => {
  document.body.replaceChildren();
  vi.resetModules();
  vi.clearAllMocks();
});

describe("web app entry point", () => {
  it("initializes Firebase and mounts the app", async () => {
    const rootElement = document.createElement("div");
    rootElement.id = "root";
    document.body.append(rootElement);
    const { initializeFirebase } = await import("./services/firebase");

    await import("./Main");

    expect(initializeFirebase).toHaveBeenCalledOnce();
    expect(createRoot).toHaveBeenCalledWith(rootElement);
    expect(vi.mocked(createRoot).mock.results[0].value.render).toHaveBeenCalledOnce();
  });

  it("signs in and keeps cribs through Firebase when it is configured", async () => {
    const rootElement = document.createElement("div");
    rootElement.id = "root";
    document.body.append(rootElement);
    const { initializeFirebase } = await import("./services/firebase");
    const { createFirebaseAccounts } = await import("./account/firebaseAccounts");
    const { createFirestoreCribStore } = await import("./crib/firestore/firestoreCribStore");
    const auth = { name: "auth" };
    const db = { name: "db" };
    vi.mocked(initializeFirebase).mockReturnValueOnce({ app: {}, auth, db } as never);

    await import("./Main");

    expect(createFirebaseAccounts).toHaveBeenCalledWith(auth, undefined);
    expect(createFirestoreCribStore).toHaveBeenCalledWith(db);
  });

  it("signs in through the browser from the desktop app's window", async () => {
    const rootElement = document.createElement("div");
    rootElement.id = "root";
    document.body.append(rootElement);
    const { initializeFirebase } = await import("./services/firebase");
    const { createFirebaseAccounts } = await import("./account/firebaseAccounts");
    const { createBrowserSignIn, inDesktopApp } = await import("./desktop/desktopApp");
    const auth = { name: "auth" };
    vi.mocked(initializeFirebase).mockReturnValueOnce({ app: {}, auth, db: {} } as never);
    vi.mocked(inDesktopApp).mockReturnValueOnce(true);

    await import("./Main");

    expect(createBrowserSignIn).toHaveBeenCalledWith(window.location.origin);
    expect(createFirebaseAccounts).toHaveBeenCalledWith(auth, "sign in through the browser");
  });

  it("reports a missing web app root", async () => {
    await expect(import("./Main")).rejects.toThrow("The web app root element is missing.");
  });
});
