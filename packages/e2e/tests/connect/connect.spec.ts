/**
 * The page the terminal and the desktop app send someone to, to sign them in
 * through the browser, since neither can show Google's sign-in itself. The
 * test plays the app, listening on this computer for the page to hand back
 * Google's ID token, and then signs in with that token as the app would.
 */
import { randomUUID } from "node:crypto";

import { signInWithGoogleIdToken } from "../emulator/auth";
import { expect, test } from "../fixtures/testFixtures";
import { googleButton, signInWithGoogle } from "../fixtures/util";
import { listenAsApp } from "./listeningApp";

/** The apps that listen on this computer, how each asks, and what the page calls itself for it. */
const askingApps = [
  { app: "terminal", asks: "", title: "Connect your terminal" },
  { app: "desktop app", asks: "&app=desktop", title: "Sign in the PunkTown app" },
] as const;

test.describe("Connecting an app", () => {
  for (const { app, asks, title } of askingApps) {
    test(`hands the ${app} a sign-in on this computer`, async ({ page, request, testUser }) => {
      const listening = await listenAsApp();

      try {
        const state = randomUUID();

        await page.goto(`/connect?port=${listening.port}&state=${state}${asks}`);
        await expect(page.getByRole("heading", { name: title })).toBeVisible();

        await signInWithGoogle(page, testUser);

        const handed = await listening.handedBack;

        expect(handed.state).toBe(state);
        // The app signs in to Firebase with the token, and so as the same person.
        expect(await signInWithGoogleIdToken(request, handed.idToken)).toMatchObject({
          uid: testUser.uid,
        });
        await expect(page.getByRole("heading", { name: "You can close this tab" })).toBeVisible();
      } finally {
        await listening.close();
      }
    });
  }

  test("refuses to hand a sign-in to a port no app may listen on", async ({ page }) => {
    await page.goto(`/connect?port=80&state=${randomUUID()}`);

    await expect(page.getByRole("heading", { name: "Connect to PunkTown" })).toBeVisible();
    await expect(
      page.getByText("This link didn't come from PunkTown on this computer."),
    ).toBeVisible();
    await expect(googleButton(page)).toHaveCount(0);
  });
});
