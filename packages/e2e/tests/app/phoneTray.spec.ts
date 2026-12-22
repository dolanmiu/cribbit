/**
 * The tray on a phone. It's the only way to anything in the app, so a button
 * off the side of a narrow screen is a feature nobody there can reach, and
 * only a real browser lays the tray out to tell.
 */
import type { Locator } from "@playwright/test";

import { expect, test } from "../fixtures/testFixtures";
import { meadow } from "../fixtures/util";

/** The narrowest phone still in common use. */
const phone = { width: 360, height: 740 };

const expectAllOnScreen = async (buttons: Locator): Promise<void> => {
  await expect(buttons).not.toHaveCount(0);

  for (const button of await buttons.all()) {
    await expect(button).toBeInViewport({ ratio: 1 });
  }
};

test.describe("The tray on a phone", () => {
  test.use({ viewport: phone });

  test("keeps every mode's buttons on the screen", async ({ authenticatedPage: page }) => {
    const tray = meadow(page);
    const modes = tray.getByRole("group", { name: "Mode" });

    await expectAllOnScreen(tray.getByRole("button"));

    await modes.getByRole("button", { name: "Build" }).click();
    await expectAllOnScreen(tray.getByRole("button"));

    await modes.getByRole("button", { name: "Buy" }).click();
    await expectAllOnScreen(modes.getByRole("button"));
    await expectAllOnScreen(tray.getByRole("group", { name: "Aisles" }).getByRole("button"));
  });

  test("scrolls an aisle along to its last piece", async ({ authenticatedPage: page }) => {
    const tray = meadow(page);

    await tray.getByRole("group", { name: "Mode" }).getByRole("button", { name: "Buy" }).click();

    const shelf = tray.getByRole("group", { name: "Work furniture" });
    const last = shelf.getByRole("button").last();

    await expect(last).not.toBeInViewport({ ratio: 1 });
    // By the wheel, since a script can scroll what a person can't.
    await shelf.getByRole("button").first().hover();
    await page.mouse.wheel(2000, 0);
    await expect(last).toBeInViewport({ ratio: 1 });
  });
});
