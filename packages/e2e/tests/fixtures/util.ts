/**
 * Helpers for driving the web app.
 */
import { expect, type Locator, type Page } from "@playwright/test";

/**
 * The meadow's controls, which show once someone signed in has a crib open.
 * Their heading is the crib's name.
 */
export const meadow = (page: Page): Locator => {
  return page.getByRole("region", { name: "Meadow controls" });
};

/** The open crib's name, which heads the meadow's controls. */
export const cribName = (page: Page): Locator => {
  return meadow(page).getByRole("heading", { level: 1 });
};

/**
 * How long a crib may take to open. The first time someone signs in it's
 * founded first, and then the meadow is drawn, in software in every browser
 * the suite drives, which a busy machine slows down a good deal.
 */
export const meadowTimeout = 30_000;

/** Google's button on the sign-in card, the connect page and the like. */
export const googleButton = (page: Page): Locator => {
  return page.getByRole("button", { name: "Continue with Google" });
};

/**
 * Signs in through the Google button the page is showing, as `account`.
 *
 * The button opens Google's sign-in in a popup, which the Auth emulator serves
 * in Google's place: it lists every Google account the emulator holds, and
 * choosing one signs in as it, much as choosing an account on Google's own
 * chooser does. The popup closes itself once the app has the account.
 */
export const signInWithGoogle = async (
  page: Page,
  account: { readonly email: string },
): Promise<void> => {
  const popupOpened = page.waitForEvent("popup");

  await googleButton(page).click();

  const popup = await popupOpened;
  const closed = popup.waitForEvent("close");

  await popup.getByText(account.email, { exact: true }).click();
  await closed;
};

/** The pages of the Options dialog. */
export type OptionsPage = "Plugins" | "Crib" | "People" | "Account" | "Controls";

/** Opens the Options dialog from the meadow's tray, on one of its pages. */
export const openOptions = async (page: Page, on: OptionsPage): Promise<Locator> => {
  await meadow(page).getByRole("button", { name: "Options" }).click();

  const dialog = page.getByRole("dialog", { name: "Options" });

  await dialog.getByRole("tab", { name: on }).click();

  return dialog;
};

export const closeOptions = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Close options" }).click();
  await expect(page.getByRole("dialog", { name: "Options" })).toBeHidden();
};

/**
 * A name no other test, in this run or an earlier one on the same stack, has
 * used. Every crib starts out with the same name, so a test that tells two
 * apart, or finds one by its name, renames it to one of these first.
 */
export const uniqueName = (prefix: string): string => {
  return `${prefix} ${Math.random().toString(36).slice(2, 8)}`;
};

/** Renames the open crib from the Crib page, as its owner, and waits for the meadow to show it. */
export const renameCrib = async (page: Page, name: string): Promise<void> => {
  const form = (await openOptions(page, "Crib")).getByRole("form", { name: "Rename the crib" });

  await form.getByRole("textbox", { name: "Name" }).fill(name);
  await form.getByRole("button", { name: "Rename" }).click();
  await closeOptions(page);
  await expect(cribName(page)).toHaveText(name);
};

/** The open invite links on the People page, newest first. */
export const inviteLinks = (dialog: Locator): Locator => {
  return dialog.getByRole("list", { name: "Open invite links" }).getByRole("listitem");
};

/**
 * Makes the crib's invite link from the People page, as its owner, and
 * resolves to it, leaving the dialog open.
 *
 * It's the crib's only one: the page reads its invites a moment after it
 * opens, so a count taken first can't be trusted, but a crib starts with none,
 * so once there is one it's this.
 */
export const makeInviteLink = async (page: Page): Promise<string> => {
  const dialog = await openOptions(page, "People");

  await dialog.getByRole("button", { name: "Make an invite link" }).click();
  await expect(inviteLinks(dialog)).toHaveCount(1);

  return (await inviteLinks(dialog).getByText("/join/").textContent()) ?? "";
};

/**
 * Brings `guest` into the crib `owner` has open, through an invite link, as
 * the person would: the owner makes a link, and the guest opens it and joins.
 * Both are left on the meadow of that crib.
 *
 * @returns The link the guest joined by, still open.
 */
export const joinByInvite = async (owner: Page, guest: Page): Promise<string> => {
  const name = (await cribName(owner).textContent()) ?? "";
  const link = await makeInviteLink(owner);

  await closeOptions(owner);
  await guest.goto(link);
  await guest.getByRole("button", { name: `Join ${name}` }).click();
  await expect(cribName(guest)).toHaveText(name, { timeout: meadowTimeout });

  return link;
};
