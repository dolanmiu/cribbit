/**
 * Signing in with Google, and out again. The Auth emulator plays Google's
 * sign-in popup, so this drives the sign-in card's own Google button end to
 * end, through to the crib Firestore founds for someone new.
 */
import { cribChildPath, cribPath } from "@punktown/models";

import { readDocument } from "../emulator/firestore";
import { expect, test } from "../fixtures/testFixtures";
import {
  cribName,
  googleButton,
  meadow,
  meadowTimeout,
  openOptions,
  signInWithGoogle,
} from "../fixtures/util";

test.describe("Signing in", () => {
  test("shows someone signed out only the sign-in card", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "PunkTown" })).toBeVisible();
    await expect(googleButton(page)).toBeEnabled();
    await expect(meadow(page)).toHaveCount(0);
  });

  test("signs someone new in with Google and founds their first crib", async ({
    page,
    request,
    testUser,
  }) => {
    await page.goto("/");
    await signInWithGoogle(page, testUser);

    // Someone's first crib is founded at their own uid, with them as its owner.
    await expect(cribName(page)).toHaveText("Mossbell Meadow", { timeout: meadowTimeout });
    expect(await readDocument(request, cribPath(testUser.uid))).toMatchObject({
      name: "Mossbell Meadow",
      ownerUid: testUser.uid,
    });
    expect(
      await readDocument(request, cribChildPath(testUser.uid, "members", testUser.uid)),
    ).toMatchObject({ uid: testUser.uid, role: "owner", displayName: testUser.name });

    const people = await openOptions(page, "People");

    await expect(
      people.getByRole("list", { name: "People in the crib" }).getByRole("listitem"),
    ).toHaveText([`${testUser.name}(you)Owns the crib`]);
  });

  test("stays signed in when the page is reloaded", async ({ authenticatedPage: page }) => {
    await page.reload();

    await expect(meadow(page)).toBeVisible({ timeout: meadowTimeout });
    await expect(googleButton(page)).toHaveCount(0);
  });

  test("signs out from the Account page, and stays signed out", async ({
    authenticatedPage: page,
    testUser,
  }) => {
    const account = await openOptions(page, "Account");

    await expect(account).toContainText(testUser.name);
    await account.getByRole("button", { name: "Sign out" }).click();

    await expect(googleButton(page)).toBeVisible();
    await expect(meadow(page)).toHaveCount(0);

    await page.reload();
    await expect(googleButton(page)).toBeVisible();
  });
});
