import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { CribSnapshot } from "../../../crib/cribSnapshot";
import { sampleCrib } from "../../../crib/sampleCrib.test-utils";
import { fakeCribChoice, InMeadow } from "../../../CribChooser/CribChoice.test-utils";
import { createFakePeople, pipsCrib } from "../../../people/fakePeople.test-utils";
import { CribPanel } from "./CribPanel";

const cloversCrib = {
  ...pipsCrib,
  cribId: "clovers-crib",
  name: "Thistle Hollow",
  role: "player" as const,
  ownerName: "Clover",
};

const renderPanel = (
  crib: CribSnapshot = sampleCrib(),
  cribs: (typeof pipsCrib)[] = [pipsCrib, cloversCrib],
  setTaskLimit = vi.fn<(minutes: number | null) => Promise<void>>(async () => {}),
) => {
  const { people } = createFakePeople(cribs);
  const choice = fakeCribChoice({ people });

  render(
    <InMeadow choice={choice}>
      <CribPanel
        crib={crib}
        setHosting={vi.fn(async () => {})}
        setMergeOnAccept={vi.fn(async () => {})}
        setTaskLimit={setTaskLimit}
      />
    </InMeadow>,
  );

  return { choice, setTaskLimit, user: userEvent.setup() };
};

describe("CribPanel", () => {
  it("lets the owner rename the crib", async () => {
    const { choice, user } = renderPanel();
    const name = screen.getByRole("textbox", { name: "Name" });

    await user.clear(name);
    await user.click(screen.getByRole("button", { name: "Rename" }));

    expect(screen.getByText("Give the crib a name.")).toBeInTheDocument();
    expect(choice.renameCrib).not.toHaveBeenCalled();

    await user.type(name, "  Thistle Hollow ");
    await user.click(screen.getByRole("button", { name: "Rename" }));

    expect(choice.renameCrib).toHaveBeenCalledWith("crib-1", "Thistle Hollow");
  });

  it("says when the new name didn't save", async () => {
    const { choice, user } = renderPanel();
    choice.renameCrib.mockRejectedValueOnce(new Error("permission-denied"));

    await user.type(screen.getByRole("textbox", { name: "Name" }), "!");
    await user.click(screen.getByRole("button", { name: "Rename" }));

    expect(await screen.findByText("The name didn't save. Try again.")).toBeInTheDocument();
  });

  it("leaves a player's crib's name to its owner", () => {
    renderPanel({ ...sampleCrib(), ownerUid: "clover-uid" });

    expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument();
    expect(screen.getByText(/^Mossbell Meadow: where your critters run/)).toBeInTheDocument();
  });

  it("shows everyone how long a task may run, and leaves it to the owner", () => {
    renderPanel({ ...sampleCrib(), ownerUid: "clover-uid", taskLimitMinutes: 120 });
    const limits = screen.getByRole("group", { name: "How long a task may run" });

    expect(within(limits).getByRole("button", { name: "2 hours" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(limits).getByRole("button", { name: "No limit" })).toBeDisabled();
    expect(
      screen.getByText(/^A task still running after 2 hours stops, and fails saying why\./),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Only the crib's owner can change this.")).toHaveLength(3);
  });

  it("says when how long a task may run couldn't be changed", async () => {
    const setTaskLimit = vi.fn<(minutes: number | null) => Promise<void>>(async () => {
      throw new Error("Missing or insufficient permissions.");
    });
    const { user } = renderPanel(sampleCrib(), undefined, setTaskLimit);
    const limits = screen.getByRole("group", { name: "How long a task may run" });

    await user.click(within(limits).getByRole("button", { name: "30 min" }));

    expect(setTaskLimit).toHaveBeenCalledWith(30);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't change how long a task may run.",
    );
    expect(within(limits).getByRole("button", { name: "No limit" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("runs no checkouts in a browser tab, which can't reach this computer's folders", () => {
    renderPanel();

    expect(
      screen.queryByRole("heading", { name: "Checkouts on this computer" }),
    ).not.toBeInTheDocument();
  });

  it("lists every crib they're in, to open another", async () => {
    const { choice, user } = renderPanel();
    const cribs = within(await screen.findByRole("region", { name: "Your cribs" }));

    expect(cribs.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Mossbell Meadow YoursOpen now",
      "Thistle Hollow Clover'sOpen",
    ]);
    expect(
      cribs.queryByRole("button", { name: "Make a crib of your own" }),
    ).not.toBeInTheDocument();

    await user.click(cribs.getByRole("button", { name: "Open Thistle Hollow, Clover's" }));

    expect(choice.openCrib).toHaveBeenCalledWith("clovers-crib");
  });

  it("offers a crib of their own to someone only in other people's", async () => {
    const { choice, user } = renderPanel({ ...sampleCrib(), cribId: "clovers-crib" }, [
      cloversCrib,
    ]);

    await user.click(await screen.findByRole("button", { name: "Make a crib of your own" }));

    expect(choice.foundCrib).toHaveBeenCalledOnce();
  });

  it("says when their own crib couldn't be made", async () => {
    const { choice, user } = renderPanel({ ...sampleCrib(), cribId: "clovers-crib" }, [
      cloversCrib,
    ]);
    choice.foundCrib.mockRejectedValueOnce(new Error("unavailable"));

    await user.click(await screen.findByRole("button", { name: "Make a crib of your own" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Your crib couldn't be made."),
    );
    expect(screen.getByRole("button", { name: "Make a crib of your own" })).toBeEnabled();
  });
});
