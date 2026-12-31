import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AccountProvider } from "../account/AccountContext";
import { pip } from "../account/fakeAccounts.test-utils";
import type { OpenCrib } from "../crib/cribSnapshot";
import { createFakeCribs } from "../crib/fakeCribs.test-utils";
import { createFakePeople, pipsCrib } from "../people/fakePeople.test-utils";
import { useCribChoice } from "./CribChoiceContext";
import { CribChooser } from "./CribChooser";
import { rememberCrib } from "./rememberedCrib";

vi.mock("@react-three/fiber", async () => {
  const React = await import("react");

  return { Canvas: () => React.createElement("canvas") };
});

vi.mock("../IsometricRtsDemo", () => ({
  IsometricRtsDemo: ({ crib }: OpenCrib) => {
    const { openCrib, leaveCrib, foundCrib } = useCribChoice();

    return (
      <main aria-label="Meadow">
        <p>Meadow of {crib.name}</p>
        <button onClick={() => openCrib("clovers-crib")} type="button">
          Open Clover's
        </button>
        <button onClick={() => leaveCrib(crib.cribId)} type="button">
          Leave
        </button>
        <button onClick={() => void foundCrib()} type="button">
          Make my own
        </button>
      </main>
    );
  },
}));

afterEach(() => window.localStorage.clear());

const renderChooser = (inviteCode: string | null = null) => {
  const fakeCribs = createFakeCribs();
  const fakePeople = createFakePeople([
    { ...pipsCrib, cribId: "crib-1", role: "player", ownerName: "Clover" },
  ]);
  const onInviteAnswered = vi.fn();

  render(
    <AccountProvider value={{ account: pip, signOut: vi.fn(), mayHost: async () => false }}>
      <CribChooser
        cribs={fakeCribs.cribs}
        inviteCode={inviteCode}
        onInviteAnswered={onInviteAnswered}
        people={fakePeople.people}
      />
    </AccountProvider>,
  );

  return {
    cribs: fakeCribs.cribs,
    people: fakePeople.people,
    onInviteAnswered,
    user: userEvent.setup(),
  };
};

describe("CribChooser", () => {
  it("opens the crib chosen last on this browser", async () => {
    rememberCrib(pip.uid, "clovers-crib");
    const { cribs } = renderChooser();

    await screen.findByText("Meadow of Mossbell Meadow");

    expect(cribs.openCrib).toHaveBeenCalledWith(pip, "clovers-crib");
  });

  it("opens another of their cribs afresh, and remembers it for next time", async () => {
    const { cribs, user } = renderChooser();

    await user.click(await screen.findByRole("button", { name: "Open Clover's" }));
    await screen.findByText("Meadow of Mossbell Meadow");

    expect(cribs.openCrib).toHaveBeenLastCalledWith(pip, "clovers-crib");
    expect(cribs.openCrib).toHaveBeenCalledTimes(2);
    expect(window.localStorage.getItem(`punktown:crib:${pip.uid}`)).toBe("clovers-crib");
  });

  it("leaves a crib only once its meadow has stopped running it, then opens their own", async () => {
    rememberCrib(pip.uid, "crib-1");
    const { cribs, people, user } = renderChooser();

    await user.click(await screen.findByRole("button", { name: "Leave" }));

    await waitFor(() => expect(people.removeMember).toHaveBeenCalledWith("crib-1", pip.uid));
    expect(cribs.stopRunner.mock.invocationCallOrder[0]).toBeLessThan(
      people.removeMember.mock.invocationCallOrder[0],
    );
    await screen.findByText("Meadow of Mossbell Meadow");
    expect(cribs.openCrib).toHaveBeenLastCalledWith(pip, null);
    expect(window.localStorage.getItem(`punktown:crib:${pip.uid}`)).toBeNull();
    expect(people.removeMember).toHaveBeenCalledOnce();
  });

  it("founds a crib of their own and opens it", async () => {
    const { cribs, user } = renderChooser();

    await user.click(await screen.findByRole("button", { name: "Make my own" }));

    await waitFor(() => expect(cribs.openCrib).toHaveBeenLastCalledWith(pip, pip.uid));
    expect(cribs.foundCrib).toHaveBeenCalledWith(pip);
  });

  it("asks about an invite before opening any crib, then forgets the link", async () => {
    const { cribs, onInviteAnswered, user } = renderChooser("clovers-invite-code-1");

    await user.click(await screen.findByRole("button", { name: "Join Thistle Hollow" }));

    await screen.findByText("Meadow of Mossbell Meadow");
    expect(onInviteAnswered).toHaveBeenCalledOnce();
    expect(cribs.openCrib).toHaveBeenCalledOnce();
    expect(cribs.openCrib).toHaveBeenCalledWith(pip, "clovers-crib");
  });
});
