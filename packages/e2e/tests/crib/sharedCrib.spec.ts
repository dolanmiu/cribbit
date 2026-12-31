/**
 * A crib lives in Firestore and is shared by everyone in it: what one person
 * changes reaches the others through its listeners, without anyone reloading.
 */
import { cribPath } from "@punktown/models";

import { readDocument } from "../emulator/firestore";
import { expect, test } from "../fixtures/testFixtures";
import {
  cribName,
  joinByInvite,
  meadow,
  meadowTimeout,
  renameCrib,
  uniqueName,
} from "../fixtures/util";

test.describe("A shared crib", () => {
  test("keeps the name its owner gives it", async ({
    authenticatedPage: page,
    request,
    testUser,
  }) => {
    const name = uniqueName("Thistle Hollow");

    await renameCrib(page, name);
    // The meadow shows a write at once, before Firestore has it.
    await expect.poll(() => readDocument(request, cribPath(testUser.uid))).toMatchObject({ name });

    await page.reload();
    await expect(cribName(page)).toHaveText(name, { timeout: meadowTimeout });
  });

  test("shows a new name to everyone in it at once", async ({
    authenticatedPage: owner,
    pageAs,
    teammate,
  }) => {
    const guest = await pageAs(teammate);

    await joinByInvite(owner, guest);

    const name = uniqueName("Bluebell Bank");

    await renameCrib(owner, name);
    await expect(cribName(guest)).toHaveText(name);
  });

  test("pauses for everyone in it when one of them pauses it", async ({
    authenticatedPage: owner,
    pageAs,
    teammate,
  }) => {
    const guest = await pageAs(teammate);

    await joinByInvite(owner, guest);

    const clock = (page: typeof owner) =>
      meadow(page).getByRole("group", { name: "Pause or play the meadow" });

    await expect(clock(guest).getByRole("button", { name: "Play" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await clock(owner).getByRole("button", { name: "Pause" }).click();

    await expect(clock(guest).getByRole("button", { name: "Pause" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await clock(guest).getByRole("button", { name: "Play" }).click();

    await expect(clock(owner).getByRole("button", { name: "Play" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
