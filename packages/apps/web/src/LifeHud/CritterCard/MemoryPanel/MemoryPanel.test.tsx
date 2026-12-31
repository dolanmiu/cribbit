import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { StoredMemory } from "@punktown/crib";

import { AccountProvider } from "../../../account/AccountContext";
import { pip } from "../../../account/fakeAccounts.test-utils";
import { sampleCrib, sampleRunner } from "../../../crib/sampleCrib.test-utils";
import { findCritter } from "../../../critters/critter";
import { sampleCritters } from "../../../critters/sampleCritters";
import { MemoryPanel } from "./MemoryPanel";

const sam = { uid: "sam-uid", displayName: "Sam", photoUrl: null };
const learned = "Tests: npm test.\nThe boiler is serviced every March.";

const memory = (more: Partial<StoredMemory> = {}): StoredMemory => ({
  critterId: "pip",
  text: learned,
  writtenBy: pip.uid,
  writtenAtMs: Date.UTC(2026, 11, 24, 9, 30),
  ...more,
});

/** The panel as `account` sees it, with Pip on this player's terminal unless it's a sample critter. */
const panel = ({
  memories = [memory()] as readonly StoredMemory[],
  account = pip,
  home = "checkout" as string | null,
  onWrite = vi.fn<(text: string) => Promise<void>>(async () => {}),
} = {}) => {
  const crib = sampleCrib();
  const [first, ...rest] = crib.critters;

  return (
    <AccountProvider value={{ account, signOut: vi.fn(), mayHost: async () => false }}>
      <MemoryPanel
        crib={{
          ...crib,
          memories,
          runners: [sampleRunner({ id: "terminal", kind: "cli", home: "checkout", uid: pip.uid })],
          critters: [{ ...first, home, runner: home === null ? null : "terminal" }, ...rest],
        }}
        critter={findCritter(sampleCritters, "pip")}
        onWrite={onWrite}
      />
    </AccountProvider>
  );
};

const field = () => screen.getByRole("textbox", { name: "What Pip remembers" });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("MemoryPanel", () => {
  it("shows what the critter remembers, to anyone, but only its own person changes it", () => {
    const { unmount } = render(panel({ account: sam }));

    expect(screen.getByRole("region", { name: "What Pip remembers" }).textContent).toBe(learned);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText(/only they can change this/)).toBeInTheDocument();

    unmount();
    render(panel());

    expect(screen.getByText(/^Written .*24/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });

  it("changes what it remembers by hand, and has it forget it all", async () => {
    const onWrite = vi.fn(async () => {});

    render(panel({ onWrite }));
    press("Edit");
    expect(field()).toHaveValue(learned);
    fireEvent.change(field(), { target: { value: "  The boiler is serviced every April. " } });
    press("Save");

    expect(await screen.findByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(onWrite).toHaveBeenLastCalledWith("The boiler is serviced every April.");

    press("Edit");
    fireEvent.change(field(), { target: { value: "" } });
    press("Save");

    expect(await screen.findByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(onWrite).toHaveBeenLastCalledWith("");
  });

  it("tells a critter with nothing to remember something, and changes nothing on second thoughts", () => {
    const onWrite = vi.fn(async () => {});

    render(panel({ memories: [], onWrite }));
    expect(screen.getByText(/Pip doesn't remember anything yet/)).toBeInTheDocument();
    press("Tell it something");
    fireEvent.change(field(), { target: { value: "Never mind." } });
    press("Cancel");

    expect(screen.getByRole("button", { name: "Tell it something" })).toBeInTheDocument();
    expect(onWrite).not.toHaveBeenCalled();
  });

  it("keeps what's typed when its agent writes meanwhile, and when it doesn't save", async () => {
    const onWrite = vi.fn(async () => Promise.reject(new Error("offline")));
    const { rerender } = render(panel({ onWrite }));

    press("Edit");
    fireEvent.change(field(), { target: { value: "Mine." } });
    rerender(panel({ onWrite, memories: [memory({ text: "Its own.", writtenAtMs: Date.now() })] }));

    expect(field()).toHaveValue("Mine.");
    expect(screen.getByText(/Saving replaces what it wrote/)).toBeInTheDocument();

    press("Save");

    expect(await screen.findByText("That didn't save. Try again.")).toBeInTheDocument();
    expect(field()).toHaveValue("Mine.");
  });

  it("says a sample critter has no agent to remember anything", () => {
    render(panel({ home: null }));

    expect(screen.getByText(/no agent to remember anything/)).toBeInTheDocument();
  });
});
