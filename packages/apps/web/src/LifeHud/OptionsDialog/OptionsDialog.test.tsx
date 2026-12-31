import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { CribHosting } from "@punktown/models";

import { pip } from "../../account/fakeAccounts.test-utils";
import type { CribSnapshot } from "../../crib/cribSnapshot";
import { sampleCrib, sampleRunner, useSampleCrib } from "../../crib/sampleCrib.test-utils";
import { InMeadow } from "../../CribChooser/CribChoice.test-utils";
import { OptionsDialog } from "./OptionsDialog";

type HostingSeams = {
  readonly mayHost?: () => Promise<boolean>;
  readonly setHosting?: (hosting: CribHosting) => Promise<void>;
};

/** The dialog over a sample crib held in state, so choosing where it runs comes back as the crib. */
const StoredCrib = ({ setHosting }: { setHosting: (hosting: CribHosting) => void }) => {
  const meadow = useSampleCrib();

  return (
    <OptionsDialog
      addPlugin={meadow.addPlugin}
      crib={meadow.crib}
      removePlugin={meadow.removePlugin}
      setHosting={async (hosting) => {
        setHosting(hosting);
        await meadow.setHosting(hosting);
      }}
      setTaskLimit={meadow.setTaskLimit}
      setMergeOnAccept={meadow.setMergeOnAccept}
    />
  );
};

const openOptions = async (
  account = pip,
  signOut = vi.fn(),
  crib: CribSnapshot = sampleCrib(),
  { mayHost = vi.fn(async () => false), setHosting = vi.fn(async () => {}) }: HostingSeams = {},
) => {
  const user = userEvent.setup();
  render(
    <InMeadow account={account} mayHost={mayHost} signOut={signOut}>
      <OptionsDialog
        addPlugin={vi.fn(async () => {})}
        crib={crib}
        removePlugin={vi.fn()}
        setHosting={setHosting}
        setTaskLimit={vi.fn(async () => {})}
        setMergeOnAccept={vi.fn(async () => {})}
      />
    </InMeadow>,
  );
  await user.click(screen.getByRole("button", { name: "Options" }));
  return { dialog: await screen.findByRole("dialog", { name: "Options" }), user };
};

describe("OptionsDialog", () => {
  it("opens on the Plugins page with every other page in the rail", async () => {
    const { dialog } = await openOptions();
    const tabs = within(dialog).getAllByRole("tab");

    expect(tabs.map((tab) => tab.textContent)).toEqual([
      "Plugins",
      "Town",
      "People",
      "Account",
      "Controls",
      "LLM Models",
      "Appearance",
      "Privacy",
    ]);
    expect(within(dialog).getByRole("tab", { name: "Plugins" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(within(dialog).getByRole("heading", { name: "Plugins" })).toBeInTheDocument();
  });

  it("shows where the town runs, hosting held back without a subscription, and who runs each critter", async () => {
    const crib = sampleCrib();
    const runner = sampleRunner({ id: "sam-tab", uid: "u2", displayName: "Sam" });
    const { dialog, user } = await openOptions(pip, vi.fn(), {
      ...crib,
      runners: [runner],
      critters: crib.critters.map((critter, index) => ({
        ...critter,
        runner: index === 0 ? "sam-tab" : null,
      })),
    });

    await user.click(within(dialog).getByRole("tab", { name: "Town" }));
    const hosting = within(dialog).getByRole("group", { name: "Where it runs" });
    const running = within(dialog).getByRole("region", { name: "Running now" });

    expect(within(hosting).getByRole("radio", { name: /On your computers/ })).toBeChecked();
    expect(within(hosting).getByRole("radio", { name: /On PunkTown's servers/ })).toBeDisabled();
    expect(await within(hosting).findByText("Needs a subscription")).toBeInTheDocument();
    expect(within(hosting).queryByText(/Only the town's owner/)).not.toBeInTheDocument();
    expect(
      within(running)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "PipOn Sam's computer",
      "CloverWaiting for a computer",
      "BrambleWaiting for a computer",
    ]);
  });

  it("tells a player that only the owner chooses where the town runs", async () => {
    const mayHost = vi.fn(async () => true);
    const { dialog, user } = await openOptions(
      pip,
      vi.fn(),
      { ...sampleCrib(), ownerUid: "u2" },
      { mayHost },
    );

    await user.click(within(dialog).getByRole("tab", { name: "Town" }));

    expect(within(dialog).getByRole("radio", { name: /On your computers/ })).toBeDisabled();
    expect(within(dialog).getByRole("radio", { name: /On PunkTown's servers/ })).toBeDisabled();
    expect(within(dialog).getAllByText("Only the town's owner can change this.")).toHaveLength(3);
    expect(within(dialog).queryByText("Needs a subscription")).not.toBeInTheDocument();
    expect(mayHost).not.toHaveBeenCalled();
  });

  it("adds plugins to the town for everyone in it, keeping them after closing", async () => {
    const user = userEvent.setup();
    render(
      <InMeadow>
        <StoredCrib setHosting={vi.fn()} />
      </InMeadow>,
    );
    await user.click(screen.getByRole("button", { name: "Options" }));
    const dialog = await screen.findByRole("dialog", { name: "Options" });

    await user.type(
      within(dialog).getByRole("textbox", { name: "Server address" }),
      "https://mcp.linear.app/mcp",
    );
    await user.click(within(dialog).getByRole("button", { name: "Add server" }));

    expect(await within(dialog).findByRole("list", { name: "Your servers" })).toHaveTextContent(
      "mcp.linear.app",
    );

    await user.click(within(dialog).getByRole("button", { name: "Close options" }));
    await user.click(screen.getByRole("button", { name: "Options" }));
    const reopened = await screen.findByRole("dialog", { name: "Options" });
    await user.click(within(reopened).getByRole("button", { name: "Remove mcp.linear.app" }));

    expect(within(reopened).getByText("No servers yet")).toBeInTheDocument();
  });

  it("lets an owner with a subscription host the town, and bring it back to their computers", async () => {
    const chosen = vi.fn();
    const user = userEvent.setup();
    render(
      <InMeadow mayHost={async () => true}>
        <StoredCrib setHosting={chosen} />
      </InMeadow>,
    );
    await user.click(screen.getByRole("button", { name: "Options" }));
    const dialog = await screen.findByRole("dialog", { name: "Options" });
    await user.click(within(dialog).getByRole("tab", { name: "Town" }));
    const hosted = within(dialog).getByRole("radio", { name: /On PunkTown's servers/ });
    const local = within(dialog).getByRole("radio", { name: /On your computers/ });

    await waitFor(() => expect(hosted).toBeEnabled());
    await user.click(hosted);
    await waitFor(() => expect(hosted).toBeChecked());
    expect(within(dialog).getByRole("region", { name: "Running now" })).toHaveTextContent(
      "Waiting for PunkTown's servers",
    );

    await user.click(local);
    await waitFor(() => expect(local).toBeChecked());
    expect(chosen.mock.calls).toEqual([["hosted"], ["local"]]);
  });

  it("lets the owner limit how long a task may run, for everyone in the town", async () => {
    const user = userEvent.setup();
    render(
      <InMeadow>
        <StoredCrib setHosting={vi.fn()} />
      </InMeadow>,
    );
    await user.click(screen.getByRole("button", { name: "Options" }));
    const dialog = await screen.findByRole("dialog", { name: "Options" });
    await user.click(within(dialog).getByRole("tab", { name: "Town" }));
    const limits = within(dialog).getByRole("group", { name: "How long a task may run" });

    expect(within(limits).getByRole("button", { name: "No limit" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(dialog).toHaveTextContent("A task runs until its agent finishes, or someone stops it.");

    await user.click(within(limits).getByRole("button", { name: "1 hour" }));

    await waitFor(() =>
      expect(within(limits).getByRole("button", { name: "1 hour" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    expect(dialog).toHaveTextContent(
      "A task still running after an hour stops, and fails saying why. Time its agent spends waiting on someone's answer doesn't count.",
    );

    // Pressing the limit already chosen leaves it chosen.
    await user.click(within(limits).getByRole("button", { name: "1 hour" }));

    expect(within(limits).getByRole("button", { name: "1 hour" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("says when where the town runs couldn't be changed", async () => {
    const setHosting = vi.fn(async () => {
      throw new Error("Missing or insufficient permissions.");
    });
    const { dialog, user } = await openOptions(pip, vi.fn(), sampleCrib(), {
      mayHost: async () => true,
      setHosting,
    });

    await user.click(within(dialog).getByRole("tab", { name: "Town" }));
    const hosted = within(dialog).getByRole("radio", { name: /On PunkTown's servers/ });
    await waitFor(() => expect(hosted).toBeEnabled());
    await user.click(hosted);

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Couldn't change where the town runs.",
    );
    expect(hosted).not.toBeChecked();
    expect(hosted).toBeEnabled();
  });

  it("holds hosting back if the account can't say whether it may host", async () => {
    const { dialog, user } = await openOptions(pip, vi.fn(), sampleCrib(), {
      mayHost: async () => {
        throw new Error("offline");
      },
    });

    await user.click(within(dialog).getByRole("tab", { name: "Town" }));

    expect(await within(dialog).findByText("Needs a subscription")).toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: /On PunkTown's servers/ })).toBeDisabled();
  });

  it("says plainly that the other pages are not ready", async () => {
    const { dialog, user } = await openOptions();

    await user.click(within(dialog).getByRole("tab", { name: "LLM Models" }));

    const page = within(dialog).getByRole("tabpanel");
    expect(within(page).getByRole("heading", { name: "LLM Models" })).toBeInTheDocument();
    expect(page).toHaveTextContent("Choose which models your critters think with");
    expect(page).toHaveTextContent("Not ready yet");
  });

  it("explains how to get around the meadow, and the keys in each mode", async () => {
    const { dialog, user } = await openOptions();

    await user.click(within(dialog).getByRole("tab", { name: "Controls" }));

    const page = within(dialog).getByRole("tabpanel");
    const around = within(page).getByRole("region", { name: "Getting around" });
    expect(around).toHaveTextContent("Drag, or one fingerTurns the view and tilts it");
    expect(within(around).getByText("WASD")).toBeInTheDocument();
    expect(within(page).getByRole("region", { name: "Build" })).toHaveTextContent(
      "Ctrl+Z or ⌘ZUndoes your latest building",
    );
    expect(within(page).getByRole("region", { name: "Buy" })).toHaveTextContent(
      "RTurns the piece in hand",
    );
  });

  it("shows who is signed in on the Account page, with a way to sign out", async () => {
    const signOut = vi.fn();
    const { dialog, user } = await openOptions(pip, signOut);

    await user.click(within(dialog).getByRole("tab", { name: "Account" }));

    const page = within(dialog).getByRole("tabpanel");
    expect(within(page).getByRole("heading", { name: "Account" })).toBeInTheDocument();
    expect(page).toHaveTextContent("Pip Meadows");
    expect(within(page).queryByRole("presentation", { hidden: true })).not.toBeInTheDocument();

    await user.click(within(page).getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("shows the account's photo when it has one", async () => {
    const { dialog, user } = await openOptions({ ...pip, photoUrl: "https://example.com/pip.png" });

    await user.click(within(dialog).getByRole("tab", { name: "Account" }));

    expect(
      within(within(dialog).getByRole("tabpanel")).getByRole("presentation", { hidden: true }),
    ).toHaveAttribute("src", "https://example.com/pip.png");
  });
});
