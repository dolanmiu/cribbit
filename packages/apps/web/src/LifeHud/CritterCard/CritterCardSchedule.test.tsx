import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { AccountProvider } from "../../account/AccountContext";
import { pip } from "../../account/fakeAccounts.test-utils";
import type { OpenCrib } from "../../crib/cribSnapshot";
import { sampleRunner, useSampleCrib } from "../../crib/sampleCrib.test-utils";
import { findCritter } from "../../critters/critter";
import { sampleCritters } from "../../critters/sampleCritters";
import { CritterCard } from "./CritterCard";

type HarnessProps = { readonly editSchedule: OpenCrib["editSchedule"] };

/** Pip's card, with a terminal of this player's running Pip. */
const Harness = ({ editSchedule }: HarnessProps) => {
  const meadow = useSampleCrib();
  const [first, ...rest] = meadow.crib.critters;

  return (
    <AccountProvider value={{ account: pip, signOut: vi.fn(), mayHost: async () => false }}>
      <CritterCard
        crib={{
          ...meadow.crib,
          runners: [sampleRunner({ id: "terminal", kind: "cli", home: "checkout" })],
          critters: [{ ...first, home: "checkout", runner: "terminal" }, ...rest],
        }}
        critter={findCritter(sampleCritters, "pip")}
        onAnswer={meadow.answerQuestion}
        onBrief={meadow.writeBrief}
        onQueue={meadow.queueTask}
        onReview={meadow.reviewTask}
        onSchedule={editSchedule}
        onFreeWill={async () => {}}
        onMemory={meadow.writeMemory}
        onStop={meadow.stopTask}
        onTeam={vi.fn()}
        onTell={meadow.tellTask}
        onUndo={meadow.undoTask}
        onWithdraw={meadow.withdrawTask}
      />
    </AccountProvider>
  );
};

it("shows when the critter works in a view of its own, and sends on what's asked", () => {
  const editSchedule = vi.fn<OpenCrib["editSchedule"]>(async () => {});

  render(<Harness editSchedule={editSchedule} />);
  fireEvent.click(screen.getByRole("tab", { name: "Schedule" }));
  expect(screen.getByRole("heading", { name: "Pip's schedule" })).toBeInTheDocument();

  fireEvent.change(screen.getByRole("textbox", { name: "When Pip should work, and what at" }), {
    target: { value: "Weekdays at 8, say what's on" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Set" }));

  expect(editSchedule).toHaveBeenCalledWith(
    "pip",
    expect.objectContaining({ kind: "ask", text: "Weekdays at 8, say what's on" }),
  );
});
