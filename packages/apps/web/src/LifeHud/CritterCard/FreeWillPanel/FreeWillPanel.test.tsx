import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { type StoredFreeWill, usualFreeWill } from "@punktown/crib";

import { AccountProvider } from "../../../account/AccountContext";
import { pip as ada } from "../../../account/fakeAccounts.test-utils";
import { sampleCrib, sampleRunner } from "../../../crib/sampleCrib.test-utils";
import { findCritter } from "../../../critters/critter";
import { sampleCritters } from "../../../critters/sampleCritters";
import { FreeWillPanel } from "./FreeWillPanel";

const critter = findCritter(sampleCritters, "pip");
const sam = { uid: "sam-uid", displayName: "Sam", photoUrl: null };
const later = Date.now() + 60_000;

const show = ({
  home = "checkout" as string | null,
  account = ada,
  freeWill = null as Partial<StoredFreeWill> | null,
  onLimit = vi.fn<(dailyLimit: number) => Promise<void>>(async () => {}),
} = {}) => {
  const crib = sampleCrib();
  const [first, ...rest] = crib.critters;

  render(
    <AccountProvider value={{ account, signOut: vi.fn(), mayHost: async () => false }}>
      <FreeWillPanel
        crib={{
          ...crib,
          runners: [sampleRunner({ id: "terminal", kind: "cli", home: "checkout", uid: ada.uid })],
          critters: [{ ...first, home, runner: "terminal" }, ...rest],
          freeWills:
            freeWill === null
              ? []
              : [{ ...usualFreeWill, critterId: "pip", writtenBy: ada.uid, ...freeWill }],
        }}
        critter={critter}
        onLimit={onLimit}
      />
    </AccountProvider>,
  );

  return onLimit;
};

const limits = () => screen.getByRole("group", { name: "AI calls a day" });

describe("FreeWillPanel", () => {
  it("says what a critter does with its own time, and lets its person say how much it may", async () => {
    const onLimit = show();

    expect(
      screen.getByText("With no work to do, Pip decides for itself what to do next."),
    ).toBeInTheDocument();
    expect(within(limits()).getByRole("button", { name: "20" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    fireEvent.click(within(limits()).getByRole("button", { name: "Off" }));
    await waitFor(() => expect(onLimit).toHaveBeenCalledExactlyOnceWith(0));
  });

  it("shows what it chose lately and why, and how much of today's it has used", () => {
    show({
      freeWill: {
        calls: 3,
        callsUntilMs: later,
        lately: [
          { did: "Having a bath", thought: "Bubbles.", atMs: 2_000 },
          { did: "Pottering about the garden", thought: "", atMs: 1_000 },
        ],
      },
    });

    const lately = within(screen.getByRole("list", { name: "What Pip chose lately" }));

    expect(lately.getAllByRole("listitem")).toHaveLength(2);
    expect(lately.getByText("“Bubbles.”")).toBeInTheDocument();
    expect(screen.getByText(/^3 used today\./u)).toBeInTheDocument();
  });

  it("says when it has used the day's calls, or has none", () => {
    show({ freeWill: { dailyLimit: 10, calls: 10, callsUntilMs: later } });
    expect(screen.getByText(/has used today's calls/u)).toBeInTheDocument();

    show({ freeWill: { dailyLimit: 0 } });
    expect(screen.getByText(/^Off, so with no work to do/u)).toBeInTheDocument();
  });

  it("only shows it to anyone but whoever runs it", () => {
    show({ account: sam, freeWill: { dailyLimit: 50 } });

    for (const button of within(limits()).getAllByRole("button")) {
      expect(button).toBeDisabled();
    }
  });

  it("says when it didn't save", async () => {
    show({ onLimit: vi.fn(async () => Promise.reject(new Error("refused"))) });

    fireEvent.click(within(limits()).getByRole("button", { name: "50" }));
    expect(await screen.findByText("That didn't save. Try again.")).toBeInTheDocument();
  });

  it("has nothing for a sample critter, which has no agent", () => {
    show({ home: null });
    expect(screen.queryByRole("heading", { name: "Free will" })).not.toBeInTheDocument();
  });
});
