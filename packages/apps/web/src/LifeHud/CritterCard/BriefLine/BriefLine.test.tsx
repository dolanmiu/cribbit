import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { StoredBrief } from "@punktown/crib";

import { AccountProvider } from "../../../account/AccountContext";
import { pip } from "../../../account/fakeAccounts.test-utils";
import type { InhabitedCrib, OpenCrib } from "../../../crib/cribSnapshot";
import { sampleCrib, sampleRunner } from "../../../crib/sampleCrib.test-utils";
import { findCritter } from "../../../critters/critter";
import { sampleCritters } from "../../../critters/sampleCritters";
import { BriefLine } from "./BriefLine";

const written: StoredBrief = {
  critterId: "pip",
  prompt: "Look after the calendar.",
  workstation: "computer",
  writtenBy: pip.uid,
};

/** The sample crib with Pip living in a checkout that `runner` runs, described as `briefs` say. */
const cribOf = (
  briefs: readonly StoredBrief[] = [],
  runner: { uid: string; displayName: string } | null = pip,
): InhabitedCrib => {
  const crib = sampleCrib();
  const [first, ...rest] = crib.critters;
  const runners =
    runner === null
      ? []
      : [
          sampleRunner({
            id: "terminal",
            kind: "cli",
            home: "checkout",
            uid: runner.uid,
            displayName: runner.displayName,
          }),
        ];

  return {
    ...crib,
    briefs,
    runners,
    critters: [{ ...first, home: "checkout", runner: runner && "terminal" }, ...rest],
  };
};

const show = (
  crib: InhabitedCrib,
  onBrief: OpenCrib["writeBrief"] = vi.fn(async () => {}),
  critterId = "pip",
) =>
  render(
    <AccountProvider value={{ account: pip, signOut: vi.fn(), mayHost: async () => false }}>
      <BriefLine crib={crib} critter={findCritter(sampleCritters, critterId)} onBrief={onBrief} />
    </AccountProvider>,
  );

const open = (name = "Say who Pip is"): HTMLElement => {
  fireEvent.click(screen.getByRole("button", { name }));

  return screen.getByRole("dialog", { name: "Who Pip is" });
};

describe("BriefLine", () => {
  it("has the person running a critter say who it is, at a writing desk to begin with", async () => {
    const onBrief = vi.fn<OpenCrib["writeBrief"]>(async () => {});

    show(cribOf(), onBrief);
    expect(screen.getByText("Nobody has said who Pip is yet.")).toBeInTheDocument();

    const dialog = within(open());

    expect(dialog.getByRole("radio", { name: /writing desk/ })).toBeChecked();
    expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();

    fireEvent.change(dialog.getByRole("textbox", { name: "What Pip is and does" }), {
      target: { value: "  Plan my week. " },
    });
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));

    expect(onBrief).toHaveBeenCalledWith("pip", {
      prompt: "Plan my week.",
      workstation: "writing-desk",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("opens on what's stored, to change or to take back", async () => {
    const onBrief = vi.fn<OpenCrib["writeBrief"]>(async () => {});

    show(cribOf([written]), onBrief);
    expect(screen.getByText("Look after the calendar.")).toBeInTheDocument();

    const dialog = within(open());

    expect(dialog.getByRole("textbox")).toHaveValue("Look after the calendar.");
    expect(dialog.getByRole("radio", { name: /computer/ })).toBeChecked();
    fireEvent.click(dialog.getByRole("button", { name: "Clear" }));

    expect(onBrief).toHaveBeenCalledWith("pip", { prompt: "", workstation: "computer" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("reads as nobody's word once it's taken back", () => {
    show(cribOf([{ ...written, prompt: "" }]));

    expect(screen.getByText("Nobody has said who Pip is yet.")).toBeInTheDocument();
    expect(within(open()).queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
  });

  it("keeps the draft and says so when it doesn't save", async () => {
    show(
      cribOf([written]),
      vi.fn(() => Promise.reject(new Error("offline"))),
    );

    const dialog = within(open());

    fireEvent.change(dialog.getByRole("textbox"), { target: { value: "Plan my week." } });
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent("That didn't save. Try again.");
    expect(dialog.getByRole("textbox")).toHaveValue("Plan my week.");
  });

  it("lets everyone else read it, and says whose it is to change", () => {
    show(cribOf([written], { uid: "wren", displayName: "Wren" }));

    const dialog = within(open("Read who Pip is"));

    expect(dialog.getByText(/runs on Wren's computer, so only they can/)).toBeInTheDocument();
    expect(dialog.getByRole("textbox")).toHaveAttribute("readonly");
    expect(dialog.getByRole("radio", { name: /computer/ })).toBeDisabled();
    expect(dialog.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  it("asks for a critter nobody runs to be started before anyone says who it is", () => {
    show(cribOf([], null));

    expect(
      within(open("Read who Pip is")).getByText(/Start its terminal or the desktop app/),
    ).toBeInTheDocument();
  });

  it("has nothing to say of a sample critter, which has no agent to tell", () => {
    const { container } = show(sampleCrib());

    expect(container).toBeEmptyDOMElement();
  });
});
