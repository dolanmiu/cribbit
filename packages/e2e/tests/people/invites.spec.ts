/**
 * Bringing people into a crib with invite links, and taking them out again.
 * Nobody adds anyone else: each person writes their own membership with an
 * open invite, which the rules check, so these run the rules end to end.
 */
import { cribChildPath } from "@punktown/models";

import { readDocument } from "../emulator/firestore";
import { expect, test } from "../fixtures/testFixtures";
import {
  closeOptions,
  cribName,
  inviteLinks,
  joinByInvite,
  makeInviteLink,
  meadowTimeout,
  openOptions,
  renameCrib,
  signInWithGoogle,
  uniqueName,
} from "../fixtures/util";

test.describe("Invites", () => {
  test("let someone signed out sign in and join the crib", async ({
    authenticatedPage: owner,
    newPage,
    request,
    teammate,
    testUser,
  }) => {
    const name = uniqueName("Clover Patch");

    await renameCrib(owner, name);

    const link = await makeInviteLink(owner);
    const guest = await newPage();

    await guest.goto(link);
    await expect(guest.getByText("Someone has asked you into their crib.")).toBeVisible();

    await signInWithGoogle(guest, teammate);
    await expect(guest.getByRole("heading", { name: `Join ${name}?` })).toBeVisible();
    await expect(guest.getByText(`${testUser.name} has asked you into ${name}.`)).toBeVisible();

    await guest.getByRole("button", { name: `Join ${name}` }).click();

    await expect(cribName(guest)).toHaveText(name, { timeout: meadowTimeout });
    // Answered, the invite's code leaves the address, so a reload doesn't ask again.
    expect(new URL(guest.url()).pathname).toBe("/");
    expect(
      await readDocument(request, cribChildPath(testUser.uid, "members", teammate.uid)),
    ).toMatchObject({ uid: teammate.uid, role: "player", displayName: teammate.name });

    // The owner's People page, still open, lists them the moment they join.
    const people = owner.getByRole("list", { name: "People in the crib" });

    await expect(people.getByRole("listitem")).toHaveCount(2);
    await expect(people.getByRole("listitem").filter({ hasText: teammate.name })).toContainText(
      "Joined",
    );
  });

  test("let nobody in once withdrawn", async ({ authenticatedPage: owner, pageAs, teammate }) => {
    const name = uniqueName("Foxglove Rise");

    await renameCrib(owner, name);

    const link = await makeInviteLink(owner);
    const dialog = owner.getByRole("dialog", { name: "Options" });

    await inviteLinks(dialog).getByRole("button", { name: "Withdraw" }).click();
    await expect(inviteLinks(dialog)).toHaveCount(0);

    const guest = await pageAs(teammate);

    await guest.goto(link);
    await expect(guest.getByRole("heading", { name: "This invite isn't open" })).toBeVisible();

    await guest.getByRole("button", { name: "Go to your crib" }).click();
    // Their own, which has the name every crib starts with.
    await expect(cribName(guest)).toHaveText("Mossbell Meadow", { timeout: meadowTimeout });
  });

  test("tell someone already in the crib so, and open it", async ({
    authenticatedPage: owner,
    pageAs,
    teammate,
  }) => {
    const name = uniqueName("Hazel Dell");

    await renameCrib(owner, name);

    const guest = await pageAs(teammate);

    // They open the link they joined by again.
    const link = await joinByInvite(owner, guest);

    await guest.goto(link);
    await expect(guest.getByRole("heading", { name: `You're in ${name}` })).toBeVisible();

    await guest.getByRole("button", { name: `Open ${name}` }).click();
    await expect(cribName(guest)).toHaveText(name, { timeout: meadowTimeout });
  });

  test("can be undone by the owner taking someone out", async ({
    authenticatedPage: owner,
    pageAs,
    teammate,
  }) => {
    const name = uniqueName("Primrose Glen");

    await renameCrib(owner, name);

    const guest = await pageAs(teammate);

    await joinByInvite(owner, guest);

    const people = await openOptions(owner, "People");

    await people.getByRole("button", { name: `Take ${teammate.name} out of the crib` }).click();
    await people.getByRole("button", { name: `Remove ${teammate.name}` }).click();
    await expect(
      people.getByRole("list", { name: "People in the crib" }).getByRole("listitem"),
    ).toHaveCount(1);
    await closeOptions(owner);

    // Their meadow closes on them, and they're sent back to their own crib.
    await expect(
      guest.getByRole("heading", { name: "You're no longer in this crib" }),
    ).toBeVisible();
    await guest.getByRole("button", { name: "Go to your crib" }).click();
    // Their own, which has the name every crib starts with.
    await expect(cribName(guest)).toHaveText("Mossbell Meadow", { timeout: meadowTimeout });
  });
});
