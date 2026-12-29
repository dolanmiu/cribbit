import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { pip } from "../../../account/fakeAccounts.test-utils";
import type { CribMember } from "../../../crib/cribMember";
import type { CribSnapshot } from "../../../crib/cribSnapshot";
import { sampleCrib } from "../../../crib/sampleCrib.test-utils";
import { fakeCribChoice, InMeadow } from "../../../CribChooser/CribChoice.test-utils";
import { createFakePeople } from "../../../people/fakePeople.test-utils";
import { PeoplePanel } from "./PeoplePanel";

const clover: CribMember = {
  uid: "clover-uid",
  role: "player",
  displayName: "Clover",
  photoUrl: "https://example.com/clover.png",
  joinedAtMs: Date.UTC(2026, 11, 3, 12),
};

/** 3 December as the reader's own browser writes it: "3 Dec" in Britain, "Dec 3" in America. */
const cloverJoined = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(
  clover.joinedAtMs,
);

/** The sample crib with Clover in it too, owned by `ownerUid`. */
const sharedCrib = (ownerUid = pip.uid): CribSnapshot => {
  const crib = sampleCrib();
  const [pipMember] = crib.members;

  return {
    ...crib,
    ownerUid,
    members:
      ownerUid === pip.uid
        ? [pipMember, clover]
        : [
            { ...clover, role: "owner" },
            { ...pipMember, role: "player" },
          ],
  };
};

const renderPanel = (crib: CribSnapshot = sharedCrib()) => {
  const fake = createFakePeople();
  const choice = fakeCribChoice({ people: fake.people });

  render(
    <InMeadow choice={choice}>
      <PeoplePanel crib={crib} />
    </InMeadow>,
  );

  return { choice, people: fake.people, user: userEvent.setup() };
};

describe("PeoplePanel", () => {
  it("lists everyone in the crib, the owner first, marking who's looking", () => {
    renderPanel();

    const people = within(screen.getByRole("list", { name: "People in the crib" }));
    const [owner, player] = people.getAllByRole("listitem");

    expect(owner).toHaveTextContent("Pip Meadows(you)Owns the crib");
    expect(player).toHaveTextContent(`CloverJoined ${cloverJoined}`);
    expect(within(player).getByRole("presentation", { hidden: true })).toHaveAttribute(
      "src",
      "https://example.com/clover.png",
    );
  });

  it("lets the owner make an invite link, copy it, and withdraw it", async () => {
    const { people, user } = renderPanel();

    await user.click(screen.getByRole("button", { name: "Make an invite link" }));

    expect(people.openInvite).toHaveBeenCalledWith(
      { cribId: "crib-1", name: "Mossbell Meadow" },
      pip,
    );
    const links = await screen.findByRole("list", { name: "Open invite links" });
    const link = `${window.location.origin}/join/opened-invite-code-1`;
    expect(links).toHaveTextContent(link);
    expect(links).toHaveTextContent(/Open until/);

    await user.click(within(links).getByRole("button", { name: "Copy link" }));

    expect(await navigator.clipboard.readText()).toBe(link);
    expect(await within(links).findByRole("button", { name: "Copied" })).toBeInTheDocument();

    await user.click(within(links).getByRole("button", { name: "Withdraw" }));

    expect(people.withdrawInvite).toHaveBeenCalledWith("opened-invite-code-1");
    await waitFor(() =>
      expect(screen.queryByRole("list", { name: "Open invite links" })).not.toBeInTheDocument(),
    );
  });

  it("lists only the crib's own invites that are still open", async () => {
    const { people } = renderPanel();

    await waitFor(() =>
      expect(people.watchInvites).toHaveBeenCalledWith(
        "crib-1",
        expect.any(Function),
        expect.any(Function),
      ),
    );
    expect(screen.queryByRole("list", { name: "Open invite links" })).not.toBeInTheDocument();
  });

  it("asks the owner once more before taking someone out", async () => {
    const { people, user } = renderPanel();

    await user.click(screen.getByRole("button", { name: "Take Clover out of the crib" }));
    await user.click(screen.getByRole("button", { name: "Keep" }));

    expect(people.removeMember).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Take Clover out of the crib" }));
    await user.click(screen.getByRole("button", { name: "Remove Clover" }));

    expect(people.removeMember).toHaveBeenCalledWith("crib-1", "clover-uid");
  });

  it("says when someone couldn't be taken out", async () => {
    const { people, user } = renderPanel();
    people.removeMember.mockRejectedValueOnce(new Error("permission-denied"));

    await user.click(screen.getByRole("button", { name: "Take Clover out of the crib" }));
    await user.click(screen.getByRole("button", { name: "Remove Clover" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't remove them.");
    expect(screen.getByRole("button", { name: "Remove Clover" })).toBeEnabled();
  });

  it("gives a player a way out, after asking, but no invites or removals", async () => {
    const { choice, people, user } = renderPanel(sharedCrib("clover-uid"));

    expect(
      screen.getByText(/Only Clover, who owns Mossbell Meadow, can invite people/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Make an invite link" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /out of the crib/ })).not.toBeInTheDocument();
    expect(people.watchInvites).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Leave Mossbell Meadow" }));
    const asking = screen.getByRole("group", { name: "Leave Mossbell Meadow?" });

    await user.click(within(asking).getByRole("button", { name: "Stay" }));
    expect(choice.leaveCrib).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Leave Mossbell Meadow" }));
    await user.click(
      within(screen.getByRole("group", { name: "Leave Mossbell Meadow?" })).getByRole("button", {
        name: "Leave Mossbell Meadow",
      }),
    );

    expect(choice.leaveCrib).toHaveBeenCalledWith("crib-1");
  });
});
