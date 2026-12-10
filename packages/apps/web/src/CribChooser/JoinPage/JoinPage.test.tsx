import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AccountProvider } from "../../account/AccountContext";
import { pip } from "../../account/fakeAccounts.test-utils";
import { cloversInvite, createFakePeople, pipsCrib } from "../../people/fakePeople.test-utils";
import type { Invite } from "../../people/people";
import { JoinPage } from "./JoinPage";

vi.mock("@react-three/fiber", async () => {
  const React = await import("react");

  return { Canvas: () => React.createElement("canvas") };
});

const renderJoin = (
  code: string,
  {
    invites = [cloversInvite],
    cribs = [pipsCrib],
  }: { invites?: Invite[]; cribs?: (typeof pipsCrib)[] } = {},
) => {
  const { people } = createFakePeople(cribs, invites);
  const onOpen = vi.fn();

  render(
    <AccountProvider value={{ account: pip, signOut: vi.fn(), mayHost: async () => false }}>
      <JoinPage code={code} onOpen={onOpen} people={people} />
    </AccountProvider>,
  );

  return { people, onOpen, user: userEvent.setup() };
};

describe("JoinPage", () => {
  it("says whose crib it is, and joins it", async () => {
    const { people, onOpen, user } = renderJoin(cloversInvite.code);

    expect(screen.getByRole("status")).toHaveTextContent("Opening the invite…");
    expect(
      await screen.findByRole("heading", { name: "Join Thistle Hollow?" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Join Thistle Hollow" }));

    expect(people.join).toHaveBeenCalledWith(cloversInvite, pip);
    expect(onOpen).toHaveBeenCalledWith("clovers-crib");
  });

  it("lets them try again when joining doesn't go through", async () => {
    const { people, onOpen, user } = renderJoin(cloversInvite.code);
    people.join.mockRejectedValueOnce(new Error("permission-denied"));

    await user.click(await screen.findByRole("button", { name: "Join Thistle Hollow" }));

    expect(await screen.findByText("That didn't go through. Try again.")).toBeInTheDocument();
    expect(onOpen).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Join Thistle Hollow" }));

    expect(onOpen).toHaveBeenCalledWith("clovers-crib");
  });

  it("goes on to their own crib for now, leaving the invite be", async () => {
    const { people, onOpen, user } = renderJoin(cloversInvite.code);

    await user.click(await screen.findByRole("button", { name: "Not now" }));

    expect(onOpen).toHaveBeenCalledWith(null);
    expect(people.join).not.toHaveBeenCalled();
  });

  it("opens the crib straight away for someone already in it", async () => {
    const { onOpen, user } = renderJoin(cloversInvite.code, {
      cribs: [pipsCrib, { ...pipsCrib, cribId: "clovers-crib", role: "player" }],
    });

    expect(
      await screen.findByRole("heading", { name: "You're in Thistle Hollow" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Open Thistle Hollow" }));

    expect(onOpen).toHaveBeenCalledWith("clovers-crib");
  });

  it("says when an invite has run out, or isn't open at all", async () => {
    const expired = { ...cloversInvite, expiresAtMs: Date.now() - 1_000 };
    const { onOpen, user } = renderJoin(expired.code, { invites: [expired] });

    expect(
      await screen.findByRole("heading", { name: "This invite has run out" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Invites last a week. Ask Clover for a new link.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Go to your crib" }));
    expect(onOpen).toHaveBeenCalledWith(null);
  });

  it("says when an invite was withdrawn or never was", async () => {
    renderJoin("withdrawn-invite-code-1", { invites: [] });

    expect(
      await screen.findByRole("heading", { name: "This invite isn't open" }),
    ).toBeInTheDocument();
  });

  it("says when the invite can't be read at all", async () => {
    const { people } = createFakePeople();
    people.readInvite.mockRejectedValueOnce(new Error("unavailable"));

    render(
      <AccountProvider value={{ account: pip, signOut: vi.fn(), mayHost: async () => false }}>
        <JoinPage code={cloversInvite.code} onOpen={vi.fn()} people={people} />
      </AccountProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: "The invite couldn't be read" }),
    ).toBeInTheDocument();
  });
});
